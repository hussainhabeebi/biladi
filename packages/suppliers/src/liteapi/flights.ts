// LiteAPI flights — response normalisation (only the fields the website uses).
//
//   POST /flights/rates     → data[].journeys[] { segments[], offers[] }   (normalizeFlightSearch)
//   POST /flights/verify    → data[0].journey + data[0].changes            (normalizeFlightVerify)
//   POST /flights/prebooks  → data[0] { prebookId, price, secretKey, … }   (normalizeFlightPrebook)
//   POST /flights/bookings  → data[0].booking                              (normalizeFlightBooking)
//   GET  /flights/bookings/{id} → same booking shape
//
// Passenger types: requests use 0 adult / 1 child / 2 infant; responses use ADT / CHD / INF.

import { LiteApiError } from "./client.js";

const num = (v: any) => (typeof v === "number" && Number.isFinite(v) ? v : Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : null);
const str = (v: any) => (v === undefined || v === null ? "" : String(v));
const first = (d: any) => (Array.isArray(d) ? d[0] : d) ?? null;

export interface AirSegment {
  origin: string; originName: string; destination: string; destinationName: string;
  departure: string; arrival: string;                  // local airport time, no zone (as LiteAPI sends)
  carrierCode: string; carrierName: string; logo: string | null; flightNumber: string;
  operatedBy: string | null; durationMin: number | null; stops: number; direction: string;
}
export interface AirLeg { origin: string; destination: string; departure: string; arrival: string; durationMin: number | null; stops: number; segments: AirSegment[] }
export interface AirBaggage { cabin: string | null; checked: string | null }
export interface AirPrice { total: number; base: number; taxes: number; fees: number; currency: string; perAdult: number | null; perChild: number | null; perInfant: number | null }
export interface AirTerms { refundable: boolean | null; changeable: boolean | null; notes: { level: string; message: string }[]; changeFee: string | null; refundFee: string | null }
export interface AirOffer {
  offerId: string; expiration: string | null; price: AirPrice; fareFamily: string; seatsLeft: number | null;
  baggage: AirBaggage; terms: AirTerms;
}
export interface AirJourney { journeyKey: string; isCheapest: boolean; durationMin: number | null; legs: AirLeg[]; offers: AirOffer[] }

function segment(s: any): AirSegment {
  const c = s?.carrier ?? {};
  const operating = c.operatingCode && c.operatingCode !== c.marketingCode ? str(c.operatingName || c.operatingCode) : null;
  const logo = str(c.marketingLogo);
  return {
    origin: str(s?.originCode), originName: str(s?.originName), destination: str(s?.destinationCode), destinationName: str(s?.destinationName),
    departure: str(s?.departureTime), arrival: str(s?.arrivalTime),
    carrierCode: str(c.marketingCode), carrierName: str(c.marketingName || c.marketingCode),
    logo: /^https:\/\//.test(logo) ? logo : null,
    flightNumber: `${str(c.marketingCode)}${str(s?.flight?.marketingNumber)}`,
    operatedBy: operating, durationMin: num(s?.duration?.minutes), stops: num(s?.stopCount) ?? 0, direction: str(s?.direction || "OUTBOUND").toUpperCase(),
  };
}

const minutesBetween = (a: string, b: string) => {
  const x = Date.parse(`${a.slice(0, 19)}Z`), y = Date.parse(`${b.slice(0, 19)}Z`);
  return Number.isFinite(x) && Number.isFinite(y) ? Math.round((y - x) / 60000) : null;
};

/**
 * Splits a journey's segments into the legs the customer searched (outbound / return / each
 * multi-city flight). Uses the `direction` field, then the searched leg destinations.
 */
export function splitLegs(segments: AirSegment[], searchLegs?: { origin: string; destination: string }[], legDurations?: any[]): AirLeg[] {
  const groups: AirSegment[][] = [];
  const wanted = searchLegs?.length ?? 0;
  for (const s of segments) {
    const last = groups[groups.length - 1];
    const prev = last?.[last.length - 1];
    let startNew = !prev || prev.direction !== s.direction;
    // Multi-city legs may all say OUTBOUND: a leg ends where the customer's searched leg ends.
    if (!startNew && wanted > groups.length && searchLegs) {
      const target = searchLegs[groups.length - 1]?.destination;
      if (target && prev!.destination === target) startNew = true;
    }
    if (startNew) groups.push([s]); else last!.push(s);
  }
  return groups.map((g, i) => {
    const depart = g[0].departure, arrive = g[g.length - 1].arrival;
    const fromLiteApi = num(legDurations?.[i]?.duration?.minutes);
    const summed = g.reduce((t, s) => t + (s.durationMin ?? 0), 0);
    return {
      origin: g[0].origin, destination: g[g.length - 1].destination, departure: depart, arrival: arrive,
      durationMin: fromLiteApi ?? (g.length === 1 ? g[0].durationMin : null) ?? (summed || minutesBetween(depart, arrive)),
      stops: g.length - 1 + g.reduce((t, s) => t + s.stops, 0), segments: g,
    };
  });
}

function bagText(items: any[], type: "cabin" | "checked") {
  const adult = items.filter((b) => str(b?.bagType).toLowerCase() === type && ["", "ADT", "ALL"].includes(str(b?.passengerType).toUpperCase()));
  if (!adult.length) return null;
  return adult.map((b) => {
    const pieces = num(b?.pieces) ?? 1, kg = num(b?.weightKg);
    return `${pieces} × ${kg ? `${kg} kg` : type === "cabin" ? "cabin bag" : "bag"}`;
  }).join(", ");
}

export function normalizeBaggage(b: any): AirBaggage {
  const items: any[] = Array.isArray(b?.included) ? b.included : [];
  return {
    cabin: bagText(items, "cabin") ?? (b?.hasCarryOnBag === true ? "Cabin bag included" : b?.hasCarryOnBag === false ? null : null),
    checked: bagText(items, "checked") ?? (b?.hasCheckedBag === true ? "Checked bag included" : null),
  };
}

function feeText(f: any) {
  const d = f?.pricing?.display;
  if (d && num(d.amount) !== null) return `${str(d.currency)} ${num(d.amount)}`;
  if (num(f?.percent) !== null) return `${num(f.percent)}%`;
  return null;
}

export function normalizeTerms(t: any): AirTerms {
  return {
    refundable: typeof t?.refundable === "boolean" ? t.refundable : null,
    changeable: typeof t?.changeable === "boolean" ? t.changeable : null,
    notes: (Array.isArray(t?.summary) ? t.summary : []).map((n: any) => ({ level: str(n?.level || "info"), message: str(n?.message) })).filter((n: { message: string }) => n.message).slice(0, 8),
    changeFee: t?.changeFee ? feeText(t.changeFee) : null,
    refundFee: t?.refundFee ? feeText(t.refundFee) : null,
  };
}

export function normalizePrice(p: any): AirPrice {
  const d = p?.display ?? p ?? {};
  const pp = d.perPassenger ?? {};
  const per = (x: any) => { const v = num(x?.total); return v && v > 0 ? v : null; };
  return {
    total: num(d.total) ?? 0, base: num(d.base) ?? 0, taxes: num(d.taxes) ?? 0, fees: num(d.fees) ?? 0, currency: str(d.currency),
    perAdult: per(pp.adult), perChild: per(pp.child), perInfant: per(pp.infant),
  };
}

function offer(o: any): AirOffer | null {
  if (!o?.offerId) return null;
  return {
    offerId: str(o.offerId), expiration: o.expiration ? str(o.expiration) : null, price: normalizePrice(o.pricing),
    fareFamily: str(o.fare?.family), seatsLeft: num(o.fare?.seatsRemaining),
    baggage: normalizeBaggage(o.baggage), terms: normalizeTerms(o.terms),
  };
}

/** Rates response → journeys (each with its fare options, cheapest first), cheapest journey first. */
export function normalizeFlightSearch(res: { data?: any[] }, searchLegs?: { origin: string; destination: string }[]): AirJourney[] {
  const journeys = (res.data ?? []).flatMap((d: any) => (Array.isArray(d?.journeys) ? d.journeys : []));
  const out: AirJourney[] = [];
  for (const j of journeys) {
    const offers = (Array.isArray(j?.offers) ? j.offers : []).map(offer).filter(Boolean) as AirOffer[];
    if (!offers.length) continue;
    offers.sort((a, b) => a.price.total - b.price.total);
    const segments = (Array.isArray(j?.segments) ? j.segments : []).map(segment);
    if (!segments.length) continue;
    out.push({
      journeyKey: str(j.journeyKey), isCheapest: j.isCheapest === true, durationMin: num(j.totalDuration?.minutes),
      legs: splitLegs(segments, searchLegs, j.legDurations), offers: offers.slice(0, 6),
    });
  }
  return out.sort((a, b) => a.offers[0].price.total - b.offers[0].price.total);
}

export interface AirRequirements { document: "required" | "optional" | "none"; documentTypes: string[]; nationality: "required" | "optional" }
export interface AirVerify {
  expiration: string | null; price: AirPrice; fareFamily: string; baggage: AirBaggage; terms: AirTerms;
  requirements: AirRequirements; legs: AirLeg[]; passengers: { adults: number; children: number; infants: number };
  changes: { priceChanged: boolean; cabinChanged: boolean; fareChanged: boolean; messages: string[] };
}

export function normalizeFlightVerify(res: { data?: any[] }, searchLegs?: { origin: string; destination: string }[]): AirVerify {
  const d = first(res.data);
  const j = d?.journey;
  if (!j) throw new LiteApiError("VERIFY_INVALID", null, "LiteAPI verify returned no journey");
  const r = j.bookingRequirements ?? {};
  const doc = str(r.document).toLowerCase();
  const ch = d.changes ?? {};
  return {
    expiration: j.expiration ? str(j.expiration) : null, price: normalizePrice(j.pricing), fareFamily: str(j.fare?.family),
    baggage: normalizeBaggage(j.baggage), terms: normalizeTerms(j.terms),
    requirements: {
      document: doc === "required" ? "required" : doc === "none" || doc === "not_required" ? "none" : "optional",
      documentTypes: (Array.isArray(r.documentTypes) ? r.documentTypes : []).map(str).filter(Boolean),
      nationality: str(r.nationality).toLowerCase() === "required" ? "required" : "optional",
    },
    legs: splitLegs((Array.isArray(j.segments) ? j.segments : []).map(segment), searchLegs, j.legDurations),
    passengers: { adults: num(j.passengers?.adults) ?? 0, children: num(j.passengers?.children) ?? 0, infants: num(j.passengers?.infants) ?? 0 },
    changes: {
      priceChanged: ch.priceChanged === true, cabinChanged: ch.cabinChanged === true, fareChanged: ch.fareChanged === true,
      messages: (Array.isArray(ch.messages) ? ch.messages : []).map(str).filter(Boolean).slice(0, 6),
    },
  };
}

export interface AirPrebook {
  prebookId: string; price: number; currency: string; transactionId: string | null;
  secretKey: string | null; publishableKey: string | null; paymentTypes: string[];
}

export function normalizeFlightPrebook(res: { data?: any[] }): AirPrebook {
  const d = first(res.data);
  if (!d?.prebookId) throw new LiteApiError("PREBOOK_INVALID", null, "LiteAPI flight prebook returned no prebookId");
  const price = d.price && typeof d.price === "object" ? d.price : { amount: d.price, currency: d.currency };
  return {
    prebookId: str(d.prebookId),
    price: num(price.amount ?? price.total) ?? num(d.booking?.journey?.pricing?.display?.total) ?? 0,
    currency: str(price.currency || d.currency || d.booking?.journey?.pricing?.display?.currency),
    transactionId: d.transactionId ? str(d.transactionId) : null,
    secretKey: d.secretKey ? str(d.secretKey) : null,
    publishableKey: d.publishableKey ? str(d.publishableKey) : null,
    paymentTypes: (Array.isArray(d.paymentTypes) ? d.paymentTypes : []).map(str),
  };
}

export interface AirBookingResult {
  bookingId: string; bookingRef: string | null; status: string; paymentStatus: string | null;
  pnrs: { airline: string; pnr: string }[]; total: number | null; currency: string | null;
  ticketedAt: string | null; cancellation: { fee: number | null; refund: number | null; currency: string | null } | null;
}

export function normalizeFlightBooking(res: { data?: any[] } | any): AirBookingResult {
  const d = first(res?.data ?? res);
  const b = d?.booking ?? d;
  if (!b?.bookingId) throw new LiteApiError("BOOKING_INVALID", null, "LiteAPI returned no flight bookingId");
  const locators = (Array.isArray(b.airlineLocators) ? b.airlineLocators : []).map((l: any) => ({ airline: str(l?.airlineCode), pnr: str(l?.airlinePnr) }));
  const fromOrder = (Array.isArray(b.order?.reference?.airlineBookings) ? b.order.reference.airlineBookings : []).map((l: any) => ({ airline: str(l?.airlineCode), pnr: str(l?.pnr) }));
  const pnrs = [...locators, ...fromOrder].filter((l, i, all) => l.pnr && all.findIndex((x) => x.pnr === l.pnr) === i);
  return {
    bookingId: str(b.bookingId), bookingRef: b.bookingRef ? str(b.bookingRef) : null, status: str(b.status || "UNKNOWN").toUpperCase(),
    paymentStatus: b.paymentStatus ? str(b.paymentStatus) : null, pnrs,
    total: num(b.pricing?.totalAmount) ?? num(b.payment?.amount) ?? num(b.journey?.price?.total),
    currency: (b.pricing?.currency || b.payment?.currency || b.journey?.price?.currency) ? str(b.pricing?.currency || b.payment?.currency || b.journey?.price?.currency) : null,
    ticketedAt: b.ticketData?.ticketedAt ? str(b.ticketData.ticketedAt) : null,
    cancellation: b.cancellation ? { fee: num(b.cancellation.cancellation_fee), refund: num(b.cancellation.refund_amount), currency: b.cancellation.currency ? str(b.cancellation.currency) : null } : null,
  };
}
