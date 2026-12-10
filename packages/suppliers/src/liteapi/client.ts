// LiteAPI (Nuitée Connect) — hotels. Docs: https://docs.liteapi.travel
//
//   Search & content  https://api.liteapi.travel/v3.0   POST /hotels/rates, GET /data/hotel
//   Booking           https://book.liteapi.travel/v3.0  POST /rates/prebook, POST /rates/book,
//                                                       GET /bookings/{id}, GET /bookings?clientReference=,
//                                                       PUT /bookings/{id} (cancel)
//   Auth: header X-API-Key. Sandbox keys start with "sand_"; bookings with payment method
//   ACC_CREDIT_CARD use a hidden test card in sandbox and the account's real card in production.
//
// Rates are requested NET (margin 0); BILADI BOOKING adds its own profit.
// LiteAPI can answer HTTP 200 with an `error` object (e.g. code 2001 "no availability"):
// that is treated as a failure, like a non-2xx status.

export const LITEAPI_DATA_BASE = "https://api.liteapi.travel/v3.0";
export const LITEAPI_BOOK_BASE = "https://book.liteapi.travel/v3.0";

export type LiteApiExchange = {
  endpoint: string; method: string; url: string; status: number | null; durationMs: number;
  request?: unknown; responseText?: string; error?: string;
};
export type LiteApiRecorder = (x: LiteApiExchange) => void;

export class LiteApiError extends Error {
  constructor(public code: string, public statusCode: number | null, message: string,
    public endpoint?: string, public responseSnippet?: string) {
    super(message);
    this.name = "LiteApiError";
  }
}
/** Known LiteAPI error codes the website reacts to. */
export const LITEAPI_NO_AVAILABILITY = "2001";
export const LITEAPI_PREBOOK_TIMEOUT = "4016";

export const isSandboxKey = (key: string | undefined | null) => /^sand_/i.test(String(key ?? ""));

export interface LiteApiOccupancy { adults: number; children?: number[] }

export interface StaySearchParams {
  checkin: string; checkout: string; currency: string; guestNationality: string;
  occupancies: LiteApiOccupancy[];
  cityName?: string; countryCode?: string; hotelIds?: string[];
  limit?: number; maxRatesPerHotel?: number; roomMapping?: boolean; timeoutSeconds?: number;
}

export interface LiteApiHolder { firstName: string; lastName: string; email: string; phone: string }
export interface LiteApiGuest { occupancyNumber: number; firstName: string; lastName: string; email: string; phone?: string; remarks?: string }

export class LiteApiClient {
  private apiKey: string;
  private recorder?: LiteApiRecorder;
  private fetchImpl: typeof fetch;
  private dataBase: string;
  private bookBase: string;

  constructor(opts: { apiKey: string; recorder?: LiteApiRecorder; fetchImpl?: typeof fetch; dataBase?: string; bookBase?: string }) {
    if (!opts.apiKey) throw new LiteApiError("NOT_CONFIGURED", null, "LiteAPI key is not configured");
    this.apiKey = opts.apiKey;
    this.recorder = opts.recorder;
    this.fetchImpl = opts.fetchImpl ?? ((input, init) => fetch(input, init));   // unbound: Workers reject fetch called as a method
    this.dataBase = (opts.dataBase ?? LITEAPI_DATA_BASE).replace(/\/$/, "");
    this.bookBase = (opts.bookBase ?? LITEAPI_BOOK_BASE).replace(/\/$/, "");
  }

  get sandbox() { return isSandboxKey(this.apiKey); }

  private async call<T>(method: "GET" | "POST" | "PUT", base: "data" | "book", path: string, body: unknown, timeoutMs: number): Promise<T> {
    const url = `${base === "data" ? this.dataBase : this.bookBase}${path}`;
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let status: number | null = null;
    let text = "";
    try {
      const res = await this.fetchImpl(url, {
        method,
        headers: { "X-API-Key": this.apiKey, Accept: "application/json", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal: controller.signal,
      });
      status = res.status;
      text = await res.text();
      this.recorder?.({ endpoint: path.split("?")[0], method, url, status, durationMs: Date.now() - started, request: body, responseText: text.slice(0, 20000) });
      let json: any = null;
      try { json = text ? JSON.parse(text) : null; } catch { /* non-JSON (proxy / HTML error page) */ }
      const err = json?.error;
      if (!res.ok || (err && (err.code !== undefined || err.message))) {
        const code = String(err?.code ?? `HTTP_${res.status}`);
        const message = String(err?.message ?? err?.description ?? (res.ok ? "LiteAPI returned an error" : `LiteAPI HTTP ${res.status}`));
        throw new LiteApiError(code, res.status, message, path.split("?")[0], text.slice(0, 1500));
      }
      return json as T;
    } catch (e: any) {
      if (e instanceof LiteApiError) throw e;
      const timedOut = e?.name === "AbortError";
      this.recorder?.({ endpoint: path.split("?")[0], method, url, status, durationMs: Date.now() - started, request: body, error: timedOut ? "timeout" : String(e?.message ?? e) });
      throw new LiteApiError(timedOut ? "TIMEOUT" : "NETWORK_ERROR", status, timedOut ? `LiteAPI did not answer within ${Math.round(timeoutMs / 1000)} s` : `Could not reach LiteAPI: ${e?.message ?? e}`, path.split("?")[0]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Live rates. City search for the results page (cheapest rate per hotel); hotelIds for one hotel's rooms. */
  searchRates(p: StaySearchParams) {
    const body: Record<string, unknown> = {
      checkin: p.checkin, checkout: p.checkout, currency: p.currency, guestNationality: p.guestNationality,
      occupancies: p.occupancies.map((o) => ({ adults: o.adults, ...(o.children?.length ? { children: o.children } : {}) })),
      margin: 0,                                    // net rates: BILADI adds its own profit
      timeout: p.timeoutSeconds ?? 8,
      ...(p.hotelIds?.length ? { hotelIds: p.hotelIds, includeHotelData: true } : { cityName: p.cityName, countryCode: p.countryCode }),
      ...(p.limit ? { limit: p.limit } : {}),
      ...(p.maxRatesPerHotel ? { maxRatesPerHotel: p.maxRatesPerHotel } : {}),
      ...(p.roomMapping ? { roomMapping: true } : {}),
    };
    return this.call<{ data?: any[]; hotels?: any[] }>("POST", "data", "/hotels/rates", body, ((p.timeoutSeconds ?? 8) + 7) * 1000);
  }

  hotelDetails(hotelId: string, language?: string) {
    const q = new URLSearchParams({ hotelId, ...(language ? { language } : {}) });
    return this.call<{ data?: any }>("GET", "data", `/data/hotel?${q}`, undefined, 15000);
  }

  /** Checks the offer is still available at that price. Can take up to ~2 minutes. */
  prebook(offerId: string) {
    return this.call<{ data?: any }>("POST", "book", "/rates/prebook", { offerId, usePaymentSdk: false }, 125_000);
  }

  /** Books with the account card (sandbox: test card). clientReference prevents double bookings. */
  book(p: { prebookId: string; clientReference: string; holder: LiteApiHolder; guests: LiteApiGuest[] }) {
    return this.call<{ data?: any }>("POST", "book", "/rates/book", {
      prebookId: p.prebookId, clientReference: p.clientReference, holder: p.holder, guests: p.guests,
      payment: { method: "ACC_CREDIT_CARD" },
    }, 125_000);
  }

  getBooking(bookingId: string) {
    return this.call<{ data?: any }>("GET", "book", `/bookings/${encodeURIComponent(bookingId)}`, undefined, 30000);
  }

  /** After a lost / timed-out book response: find the booking by our own reference. */
  findByClientReference(clientReference: string) {
    return this.call<{ data?: any[] }>("GET", "book", `/bookings?clientReference=${encodeURIComponent(clientReference)}`, undefined, 30000);
  }

  cancel(bookingId: string) {
    return this.call<{ data?: any }>("PUT", "book", `/bookings/${encodeURIComponent(bookingId)}`, undefined, 60000);
  }

  // ── Flights (all on api.liteapi.travel). See ./flights.ts for the shapes. ──────────

  /** Flight offers. `marginPercent` only works when LiteAPI enabled margin editing on the account. */
  flightRates(p: FlightSearchParams) {
    return this.call<{ data?: any[] }>("POST", "data", "/flights/rates", {
      legs: p.legs, adults: p.adults,
      ...(p.children ? { children: p.children } : {}), ...(p.infants ? { infants: p.infants } : {}),
      cabinClass: p.cabinClass, currency: p.currency, ...(p.country ? { country: p.country } : {}),
      ...(p.marginPercent && p.marginPercent > 0 ? { margin: { rateSearch: p.marginPercent } } : {}),
      ...(p.sessionId ? { sessionId: p.sessionId } : {}),
    }, 60_000);
  }

  /** Re-prices one offer with the airline. HTTP 404 = the offer expired. */
  flightVerify(offerId: string, sessionId?: string) {
    return this.call<{ data?: any[] }>("POST", "data", "/flights/verify", { offerId, ...(sessionId ? { sessionId } : {}) }, 60_000);
  }

  /** Holds the offer with the passengers and opens a Stripe payment (secretKey / publishableKey). */
  flightPrebook(p: { offerId: string; contact: FlightContact; passengers: FlightPassenger[]; sessionId?: string }) {
    return this.call<{ data?: any[] }>("POST", "data", "/flights/prebooks", {
      offerId: p.offerId, usePaymentSdk: true, contact: p.contact, passengers: p.passengers,
      ...(p.sessionId ? { sessionId: p.sessionId } : {}),
    }, 90_000);
  }

  /** Books after the Stripe payment succeeded. Idempotent per prebookId. */
  flightBook(p: { prebookId: string; transactionId: string; clientReference: string }) {
    return this.call<{ data?: any[] }>("POST", "data", "/flights/bookings", {
      prebookId: p.prebookId, payment: { method: "TRANSACTION_ID", transactionId: p.transactionId }, clientReference: p.clientReference,
    }, 120_000);
  }

  flightBooking(bookingId: string) {
    return this.call<{ data?: any[] }>("GET", "data", `/flights/bookings/${encodeURIComponent(bookingId)}`, undefined, 30_000);
  }
}

export interface FlightSearchParams {
  legs: { origin: string; destination: string; date: string }[];
  adults: number; children?: number; infants?: number;
  cabinClass: "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST";
  currency: string; country?: string; marginPercent?: number; sessionId?: string;
}
export interface FlightContact { firstName: string; lastName: string; email: string; phoneCountryCode: string; phoneNumber: string }
export interface FlightPassenger {
  passengerType: 0 | 1 | 2; firstName: string; lastName: string; birthday: string; gender: "M" | "F";
  nationality: string; documentType?: string; documentNumber?: string; documentExpiry?: string; documentIssueCountry?: string;
}

// ── Normalisation (only the fields the website uses) ─────────────────────────

const money = (a: any) => (Array.isArray(a) ? a[0] : a) ?? null;
const num = (v: any) => (typeof v === "number" && Number.isFinite(v) ? v : Number.isFinite(Number(v)) ? Number(v) : null);

export interface StayCancellation { refundable: boolean; freeUntil: string | null; penalties: { from: string; amount: number; currency: string }[]; remarks: string[] }
export interface StayOffer {
  offerId: string; roomNames: string[]; boardType: string; boardName: string;
  netPrice: number; currency: string; maxOccupancy: number | null;
  cancellation: StayCancellation; payAtHotel: { description: string; amount: number; currency: string }[];
}
export interface StayHotel {
  hotelId: string; name: string; photo: string | null; address: string | null; city: string | null;
  stars: number | null; rating: number | null; reviewCount: number | null;
  latitude: number | null; longitude: number | null;
  cheapest: StayOffer | null;
}

export function normalizeCancellation(cp: any): StayCancellation {
  const infos = Array.isArray(cp?.cancelPolicyInfos) ? cp.cancelPolicyInfos : [];
  const penalties = infos
    .map((i: any) => ({ from: String(i?.cancelTime ?? ""), amount: num(i?.amount) ?? 0, currency: String(i?.currency ?? "") }))
    .filter((p: { from: string }) => p.from)
    .sort((a: { from: string }, b: { from: string }) => a.from.localeCompare(b.from));
  const refundable = String(cp?.refundableTag ?? "").toUpperCase() === "RFN";
  return {
    refundable,
    freeUntil: refundable && penalties.length ? penalties[0].from : null,
    penalties,
    remarks: (Array.isArray(cp?.hotelRemarks) ? cp.hotelRemarks : []).map(String).filter(Boolean),
  };
}

export function normalizeOffer(rt: any): StayOffer | null {
  const rates: any[] = Array.isArray(rt?.rates) ? rt.rates : [];
  if (!rt?.offerId || !rates.length) return null;
  const offerTotal = money(rt.offerRetailRate);
  const sum = rates.reduce((s, r) => s + (num(money(r?.retailRate?.total)?.amount) ?? 0), 0);
  const currency = String(offerTotal?.currency ?? money(rates[0]?.retailRate?.total)?.currency ?? "");
  const payAtHotel = rates.flatMap((r) => (Array.isArray(r?.retailRate?.taxesAndFees) ? r.retailRate.taxesAndFees : []))
    .filter((t: any) => t && t.included === false)
    .map((t: any) => ({ description: String(t.description ?? "Taxes and fees"), amount: num(t.amount) ?? 0, currency: String(t.currency ?? currency) }));
  return {
    offerId: String(rt.offerId),
    roomNames: rates.map((r) => String(r?.name ?? rt.name ?? "Room")),
    boardType: String(rates[0]?.boardType ?? ""),
    boardName: String(rates[0]?.boardName ?? rates[0]?.boardType ?? ""),
    netPrice: Math.round(((num(offerTotal?.amount) ?? sum) + Number.EPSILON) * 100) / 100,
    currency,
    maxOccupancy: num(rates[0]?.maxOccupancy),
    cancellation: normalizeCancellation(rates[0]?.cancellationPolicies),
    payAtHotel,
  };
}

/** Rates response → hotels (with cheapest offer), cheapest first. */
export function normalizeStaySearch(res: { data?: any[]; hotels?: any[] }): StayHotel[] {
  const info = new Map((res.hotels ?? []).map((h: any) => [String(h.id), h]));
  return (res.data ?? []).map((d: any): StayHotel => {
    const h: any = info.get(String(d.hotelId)) ?? {};
    const offers = (d.roomTypes ?? []).map(normalizeOffer).filter(Boolean) as StayOffer[];
    offers.sort((a, b) => a.netPrice - b.netPrice);
    return {
      hotelId: String(d.hotelId), name: String(h.name ?? "Hotel"), photo: h.main_photo ?? h.thumbnail ?? null,
      address: h.address ?? null, city: h.city_name ?? null, stars: num(h.stars), rating: num(h.rating),
      reviewCount: num(h.review_count), latitude: num(h.latitude), longitude: num(h.longitude),
      cheapest: offers[0] ?? null,
    };
  }).filter((h) => h.cheapest).sort((a, b) => a.cheapest!.netPrice - b.cheapest!.netPrice);
}

/** One hotel's offers, cheapest first. */
export function normalizeHotelOffers(res: { data?: any[] }): StayOffer[] {
  const offers = (res.data ?? []).flatMap((d: any) => (d.roomTypes ?? []).map(normalizeOffer)).filter(Boolean) as StayOffer[];
  return offers.sort((a, b) => a.netPrice - b.netPrice);
}

export interface StayPrebook {
  prebookId: string; hotelId: string; checkin: string; checkout: string;
  netPrice: number; currency: string;
  priceChangedPercent: number; cancellationChanged: boolean; boardChanged: boolean;
  offer: StayOffer | null; termsAndConditions: string | null;
}

export function normalizePrebook(res: { data?: any }): StayPrebook {
  const d = res.data ?? {};
  if (!d.prebookId) throw new LiteApiError("PREBOOK_INVALID", null, "LiteAPI prebook returned no prebookId");
  return {
    prebookId: String(d.prebookId), hotelId: String(d.hotelId ?? ""), checkin: String(d.checkin ?? ""), checkout: String(d.checkout ?? ""),
    netPrice: num(d.price) ?? 0, currency: String(d.currency ?? ""),
    priceChangedPercent: num(d.priceDifferencePercent) ?? 0,
    cancellationChanged: d.cancellationChanged === true, boardChanged: d.boardChanged === true,
    offer: normalizeOffer({ offerId: d.offerId ?? "prebook", rates: d.roomTypes?.[0]?.rates ?? [], offerRetailRate: [{ amount: d.price, currency: d.currency }] }),
    termsAndConditions: d.termsAndConditions ? String(d.termsAndConditions) : null,
  };
}

export interface StayBookingResult {
  bookingId: string; status: string; hotelConfirmationCode: string | null;
  hotelName: string | null; checkin: string; checkout: string;
  netPrice: number | null; currency: string | null; lastFreeCancellationDate: string | null;
  refundable: boolean | null;
}

export function normalizeBooking(d: any): StayBookingResult {
  if (!d?.bookingId) throw new LiteApiError("BOOKING_INVALID", null, "LiteAPI returned no bookingId");
  return {
    bookingId: String(d.bookingId), status: String(d.status ?? "UNKNOWN").toUpperCase(),
    hotelConfirmationCode: d.hotelConfirmationCode ? String(d.hotelConfirmationCode) : null,
    hotelName: d.hotel?.name ? String(d.hotel.name) : null,
    checkin: String(d.checkin ?? ""), checkout: String(d.checkout ?? ""),
    netPrice: num(d.price), currency: d.currency ? String(d.currency) : null,
    lastFreeCancellationDate: d.lastFreeCancellationDate ? String(d.lastFreeCancellationDate) : null,
    refundable: d.tag ? String(d.tag).toUpperCase() === "RFN" : null,
  };
}
