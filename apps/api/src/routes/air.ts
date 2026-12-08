// Flights via LiteAPI (Nuitée) — website API.
//
//   GET  /api/air/config                is LiteAPI flights on? sandbox? can the website take bookings?
//   POST /api/air/search                flight offers for one-way / return / multi-city
//   POST /api/air/verify                price check of one offer with the airline → checkId
//   POST /api/air/prebook               passengers → holds the seats, opens LiteAPI's payment form
//   POST /api/air/book                  after payment: issue the booking (idempotent)
//   GET  /api/air/bookings/:ref?key=    the customer's booking (refreshed from LiteAPI)
//
// Payment: LiteAPI's payment form (Stripe) on the website; the booking is made with the payment's
// transactionId. Checkout is sandbox-only for now (lib/air.ts). Every LiteAPI call is written to
// Admin → API Logs with supplier LITEAPI.

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import {
  normalizeFlightBooking, normalizeFlightPrebook, normalizeFlightSearch, normalizeFlightVerify, type LiteApiExchange,
} from "@biladibooking/suppliers";
import type { Env, Variables } from "../types.js";
import { loadStaySettings, loggedStay, stayClient, stayMode } from "../lib/stays.js";
import {
  flightCheckoutAllowed, flightsOn, loadAir, loadCheck, newAirReference, newHexId, publicAir, saveAir, saveCheck,
  type AirRecord, type AirStatus, type PaxCount, type SearchLeg,
} from "../lib/air.js";

export const airRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const iata = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/);
const leg = z.object({ origin: iata, destination: iata, date });
const paxShape = {
  adults:   z.number().int().min(1).max(9),
  children: z.number().int().min(0).max(8).default(0),
  infants:  z.number().int().min(0).max(4).default(0),
};
const searchShape = {
  legs: z.array(leg).min(1).max(6),
  ...paxShape,
  cabinClass: z.enum(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"]).default("ECONOMY"),
};
const today = () => new Date().toISOString().slice(0, 10);
const validSearch = (b: { legs: SearchLeg[]; adults: number; children: number; infants: number }) =>
  b.adults + b.children <= 9 && b.infants <= b.adults
  && b.legs.every((l, i) => l.origin !== l.destination && l.date >= today() && (i === 0 || l.date >= b.legs[i - 1].date));

function invalid(result: any, c: any) {
  if (!result.success) return c.json({ error: "Please check the airports, dates and travellers.", code: "INVALID_REQUEST" }, 400);
}

function airError(c: any, err: any, fallback: string) {
  const code = String(err?.code ?? "");
  const status = typeof err?.statusCode === "number" ? err.statusCode : null;
  if (status === 404 || code === "HTTP_404") return c.json({ error: "This fare has expired. Please search again and choose a flight.", code: "OFFER_EXPIRED", requestId: err?.requestId }, 410);
  if (status === 403) return c.json({ error: "Flight booking is not available yet.", code: "NOT_ENTITLED", requestId: err?.requestId }, 503);
  if (code === "TIMEOUT") return c.json({ error: "The airline system is slow to answer. Please try again.", code: "TIMEOUT", requestId: err?.requestId }, 504);
  if (code === "NOT_CONFIGURED") return c.json({ error: "Flight booking is not available yet.", code: "NOT_CONFIGURED" }, 503);
  if (status === 400 || status === 422) return c.json({ error: `${fallback} ${String(err?.message ?? "").slice(0, 200)}`.trim(), code: "SUPPLIER_REJECTED", requestId: err?.requestId }, 422);
  return c.json({ error: fallback, code: code || "LITEAPI_ERROR", requestId: err?.requestId }, 502);
}

async function settingsOr503(c: any) {
  const s = await loadStaySettings(c.env, c.get("tenantId"));
  if (!flightsOn(s)) return { s, res: c.json({ error: "Flight booking is not available yet.", code: "NOT_ENABLED" }, 503) };
  return { s, res: null };
}

async function rateLimited(c: any, name: string, perHour: number) {
  const ip = c.req.header("cf-connecting-ip") ?? c.req.header("x-forwarded-for") ?? "x";
  const key = `air_${name}_rl:${c.get("tenantId")}:${ip}:${new Date().toISOString().slice(0, 13)}`;
  const used = Number(await c.env.SESSIONS_KV.get(key).catch(() => null) ?? 0);
  if (used >= perHour) return true;
  c.executionCtx.waitUntil(c.env.SESSIONS_KV.put(key, String(used + 1), { expirationTtl: 3700 }).catch(() => {}));
  return false;
}

// ── Config ────────────────────────────────────────────────────────────────────

airRoutes.get("/config", async (c) => {
  const s = await loadStaySettings(c.env, c.get("tenantId"));
  return c.json({ enabled: flightsOn(s), mode: stayMode(s), checkoutAllowed: flightCheckoutAllowed(s), currency: s.currency });
});

// ── Search ────────────────────────────────────────────────────────────────────

airRoutes.post("/search", zValidator("json", z.object(searchShape).refine(validSearch), invalid), async (c) => {
  const b = c.req.valid("json");
  const { s, res } = await settingsOr503(c); if (res) return res;
  const sink: LiteApiExchange[] = [];
  const client = stayClient(s, sink);
  try {
    const raw = await loggedStay(c, "flights/rates (search)", { legs: b.legs, adults: b.adults, children: b.children, infants: b.infants, cabin: b.cabinClass }, sink,
      () => client.flightRates({
        legs: b.legs, adults: b.adults, children: b.children, infants: b.infants, cabinClass: b.cabinClass,
        currency: s.currency, country: s.nationality, marginPercent: s.flightMarkupPercent,
      }), (r) => ({ journeys: (r.data ?? []).reduce((t: number, d: any) => t + (d?.journeys?.length ?? 0), 0) }));
    const journeys = normalizeFlightSearch(raw, b.legs).slice(0, 80);
    return c.json({ currency: s.currency, sandbox: stayMode(s) === "SANDBOX", checkoutAllowed: flightCheckoutAllowed(s), journeys });
  } catch (err) {
    return airError(c, err, "Flight search failed. Please try again.");
  }
});

// ── Verify (price check) ──────────────────────────────────────────────────────

airRoutes.post("/verify", zValidator("json", z.object({ offerId: z.string().min(10).max(4000), ...searchShape }).refine(validSearch), invalid), async (c) => {
  const b = c.req.valid("json");
  const { s, res } = await settingsOr503(c); if (res) return res;
  const sink: LiteApiExchange[] = [];
  const client = stayClient(s, sink);
  try {
    const raw = await loggedStay(c, "flights/verify", { legs: b.legs }, sink, () => client.flightVerify(b.offerId),
      (r) => ({ total: r.data?.[0]?.journey?.pricing?.display?.total, currency: r.data?.[0]?.journey?.pricing?.display?.currency, changes: r.data?.[0]?.changes ?? null }));
    const v = normalizeFlightVerify(raw, b.legs);
    const pax: PaxCount = { adults: b.adults, children: b.children, infants: b.infants };
    const check = {
      checkId: newHexId(), offerId: b.offerId, searchLegs: b.legs, pax,
      price: v.price.total, currency: v.price.currency || s.currency, fareFamily: v.fareFamily, legs: v.legs,
      baggage: v.baggage, terms: v.terms, requirements: v.requirements, expiration: v.expiration, createdAt: new Date().toISOString(),
    };
    await saveCheck(c.env, c.get("tenantId"), check);
    const { offerId: _o, ...out } = check;
    return c.json({ ...out, priceDetail: v.price, changes: v.changes, sandbox: stayMode(s) === "SANDBOX", checkoutAllowed: flightCheckoutAllowed(s) });
  } catch (err) {
    return airError(c, err, "This fare could not be confirmed. Please choose another flight.");
  }
});

// ── Prebook: passengers + hold + payment form ────────────────────────────────

const name = z.string().trim().min(1).max(50).regex(/^[A-Za-z][A-Za-z' -]*$/, "Latin letters only, as in the passport");
const passenger = z.object({
  type: z.enum(["ADULT", "CHILD", "INFANT"]),
  firstName: name, lastName: name,
  birthday: date, gender: z.enum(["M", "F"]),
  nationality: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/),
  documentNumber: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{5,20}$/).optional(),
  documentExpiry: date.optional(),
  documentIssueCountry: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).optional(),
});

/** Age in whole years on a given date. */
function ageOn(birthday: string, on: string) {
  const [by, bm, bd] = birthday.split("-").map(Number), [y, m, d] = on.split("-").map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

airRoutes.post("/prebook", zValidator("json", z.object({
  checkId: z.string().regex(/^[0-9a-f]{32}$/),
  contact: z.object({
    firstName: name, lastName: name, email: z.string().trim().email().max(120),
    phoneCountryCode: z.string().trim().regex(/^\d{1,4}$/), phoneNumber: z.string().trim().regex(/^\d{5,14}$/),
  }),
  passengers: z.array(passenger).min(1).max(13),
}), invalid), async (c) => {
  const b = c.req.valid("json");
  const tenantId = c.get("tenantId");
  const { s, res } = await settingsOr503(c); if (res) return res;
  if (!flightCheckoutAllowed(s)) {
    return c.json({ error: "Online flight payment is not available yet. Please contact us to book this flight.", code: "PAYMENT_NOT_AVAILABLE" }, 403);
  }
  const check = await loadCheck(c.env, tenantId, b.checkId);
  if (!check) return c.json({ error: "This fare has expired. Please search again and choose a flight.", code: "OFFER_EXPIRED" }, 410);

  // Passenger list must match the search, with ages that fit each type on the last flight date.
  const count = (t: string) => b.passengers.filter((p) => p.type === t).length;
  if (count("ADULT") !== check.pax.adults || count("CHILD") !== check.pax.children || count("INFANT") !== check.pax.infants) {
    return c.json({ error: "Please enter every traveller you searched for.", code: "INVALID_REQUEST" }, 400);
  }
  const lastDate = check.searchLegs[check.searchLegs.length - 1].date;
  const firstDate = check.searchLegs[0].date;
  for (const p of b.passengers) {
    const age = ageOn(p.birthday, lastDate);
    const ok = p.birthday < firstDate && (p.type === "ADULT" ? age >= 12 : p.type === "CHILD" ? age >= 2 && age <= 11 : ageOn(p.birthday, lastDate) < 2);
    if (!ok) return c.json({ error: `Date of birth of ${p.firstName} ${p.lastName} does not match ${p.type.toLowerCase()} age on the travel dates.`, code: "INVALID_REQUEST" }, 400);
    if (check.requirements.document === "required" && (!p.documentNumber || !p.documentExpiry || !p.documentIssueCountry)) {
      return c.json({ error: "Passport number, expiry and issuing country are required for this flight.", code: "INVALID_REQUEST" }, 400);
    }
    if (p.documentExpiry && p.documentExpiry <= lastDate) {
      return c.json({ error: `The passport of ${p.firstName} ${p.lastName} expires before the trip ends.`, code: "INVALID_REQUEST" }, 400);
    }
  }
  if (await rateLimited(c, "prebook", 15)) return c.json({ error: "Too many booking attempts. Please try again later.", code: "RATE_LIMITED" }, 429);

  const sink: LiteApiExchange[] = [];
  const client = stayClient(s, sink);
  const typeCode = { ADULT: 0, CHILD: 1, INFANT: 2 } as const;
  try {
    const raw = await loggedStay(c, "flights/prebooks", { passengers: b.passengers.length, legs: check.searchLegs }, sink,
      () => client.flightPrebook({
        offerId: check.offerId, contact: b.contact,
        passengers: b.passengers.map((p) => ({
          passengerType: typeCode[p.type], firstName: p.firstName, lastName: p.lastName, birthday: p.birthday, gender: p.gender, nationality: p.nationality,
          ...(p.documentNumber ? { documentType: "passport", documentNumber: p.documentNumber } : {}),
          ...(p.documentExpiry ? { documentExpiry: p.documentExpiry } : {}),
          ...(p.documentIssueCountry ? { documentIssueCountry: p.documentIssueCountry } : {}),
        })),
      }), (r) => ({ prebookId: r.data?.[0]?.prebookId, price: r.data?.[0]?.price, currency: r.data?.[0]?.currency, paymentTypes: r.data?.[0]?.paymentTypes }));
    const p = normalizeFlightPrebook(raw);
    if (!p.secretKey || !p.transactionId) {
      return c.json({ error: "The payment form could not be opened. Please try again.", code: "PAYMENT_NOT_AVAILABLE" }, 502);
    }
    const now = new Date().toISOString();
    const record: AirRecord = {
      reference: newAirReference(), accessKey: newHexId(), tenantId, sandbox: stayMode(s) === "SANDBOX", status: "PAYMENT_PENDING",
      prebookId: p.prebookId, transactionId: p.transactionId, liteapiBookingId: null, liteapiBookingRef: null, pnrs: [],
      legs: check.legs, fareFamily: check.fareFamily, baggage: check.baggage, terms: check.terms, pax: check.pax,
      price: p.price || check.price, currency: p.currency || check.currency,
      contact: { firstName: b.contact.firstName, lastName: b.contact.lastName, email: b.contact.email, phone: `+${b.contact.phoneCountryCode} ${b.contact.phoneNumber}` },
      passengers: b.passengers.map((x) => ({
        type: x.type, firstName: x.firstName, lastName: x.lastName, birthday: x.birthday, gender: x.gender, nationality: x.nationality,
        documentNumberLast4: x.documentNumber ? x.documentNumber.slice(-4) : null, documentExpiry: x.documentExpiry ?? null,
      })),
      createdAt: now, updatedAt: now,
    };
    await saveAir(c.env, record, true);
    return c.json({
      reference: record.reference, accessKey: record.accessKey, price: record.price, currency: record.currency,
      previousPrice: check.price, priceChanged: Math.abs(record.price - check.price) >= 0.01,
      payment: { secretKey: p.secretKey, environment: record.sandbox ? "sandbox" : "live" },
    }, 201);
  } catch (err) {
    return airError(c, err, "The airline could not hold these seats. Please check the details or choose another flight.");
  }
});

// ── Book (after payment) ──────────────────────────────────────────────────────

const statusFrom = (liteapiStatus: string, current: AirStatus): AirStatus =>
  liteapiStatus === "CONFIRMED" ? "CONFIRMED"
    : liteapiStatus.startsWith("CANCEL") ? "CANCELLED"
      : liteapiStatus === "FAILED" ? "FAILED"
        : current === "CONFIRMED" ? current : "PENDING_CHECK";

export const MAX_BOOK_ATTEMPTS = 4;
const RETRY_AFTER_MS = 60_000;

/** POST /flights/bookings (idempotent per prebook: a repeat returns / retries the same booking). */
async function issue(c: any, record: AirRecord, s: Awaited<ReturnType<typeof loadStaySettings>>) {
  record.bookAttempts = (record.bookAttempts ?? 0) + 1;
  record.lastBookAttemptAt = new Date().toISOString();
  const sink: LiteApiExchange[] = [];
  const raw = await loggedStay(c, "flights/bookings", { reference: record.reference, sandbox: record.sandbox, attempt: record.bookAttempts }, sink,
    () => stayClient(s, sink).flightBook({ prebookId: record.prebookId, transactionId: record.transactionId!, clientReference: record.reference }),
    (r) => ({ bookingId: r.data?.[0]?.booking?.bookingId, status: r.data?.[0]?.booking?.status, message: r.data?.[0]?.message }));
  applyBooking(record, normalizeFlightBooking(raw));
  delete record.error;
  await saveAir(c.env, record);
}

function applyBooking(record: AirRecord, bk: ReturnType<typeof normalizeFlightBooking>) {
  record.liteapiStatus = bk.status;
  record.status = statusFrom(bk.status, record.status);
  record.liteapiBookingId = bk.bookingId;
  record.liteapiBookingRef = bk.bookingRef ?? record.liteapiBookingRef;
  if (bk.pnrs.length) record.pnrs = bk.pnrs;
}

/**
 * Brings a booking up to date with LiteAPI:
 *  - CREATED (never reached the airline, e.g. a payment hiccup) or no booking id yet → send the
 *    booking again (same prebook; at most MAX_BOOK_ATTEMPTS, one per minute)
 *  - otherwise → GET /flights/bookings/{id} (PENDING_CONFIRMATION can take a while)
 */
export async function refreshAir(c: any, record: AirRecord, s: Awaited<ReturnType<typeof loadStaySettings>>) {
  if (!s.apiKey || !["CONFIRMED", "PENDING_CHECK", "BOOKING"].includes(record.status)) return;
  const resend = (!record.liteapiBookingId || record.liteapiStatus === "CREATED") && record.transactionId
    && (record.bookAttempts ?? 1) < MAX_BOOK_ATTEMPTS
    && Date.now() - Date.parse(record.lastBookAttemptAt ?? record.updatedAt) > RETRY_AFTER_MS;
  if (resend) {
    try { await issue(c, record, s); }
    catch (err: any) { record.error = String(err?.message ?? err).slice(0, 300); await saveAir(c.env, record); }
    return;
  }
  if (!record.liteapiBookingId) return;
  const sink: LiteApiExchange[] = [];
  const raw = await loggedStay(c, "flights/bookings (detail)", { reference: record.reference }, sink, () => stayClient(s, sink).flightBooking(record.liteapiBookingId!),
    (r) => ({ status: r.data?.[0]?.booking?.status, paymentStatus: r.data?.[0]?.booking?.paymentStatus }));
  applyBooking(record, normalizeFlightBooking(raw));
  await saveAir(c.env, record);
}

airRoutes.post("/book", zValidator("json", z.object({ reference: z.string().max(40), key: z.string().regex(/^[0-9a-f]{32}$/) }), invalid), async (c) => {
  const b = c.req.valid("json");
  const tenantId = c.get("tenantId");
  const record = await loadAir(c.env, tenantId, b.reference);
  if (!record || record.accessKey !== b.key) return c.json({ error: "Booking not found" }, 404);
  if (record.status !== "PAYMENT_PENDING" && record.status !== "BOOKING") return c.json({ booking: publicAir(record) });
  const s = await loadStaySettings(c.env, tenantId);
  if (!s.apiKey || !record.transactionId) return c.json({ error: "Flight booking is not available yet.", code: "NOT_CONFIGURED" }, 503);
  if (await rateLimited(c, "book", 20)) return c.json({ error: "Too many attempts. Please try again later.", code: "RATE_LIMITED" }, 429);

  record.status = "BOOKING";
  await saveAir(c.env, record);   // saved first: a lost answer is resolved by asking again (idempotent per prebook)
  try {
    await issue(c, record, s);
    return c.json({ booking: publicAir(record) });
  } catch (err: any) {
    const unknown = ["TIMEOUT", "NETWORK_ERROR"].includes(String(err?.code)) || (typeof err?.statusCode === "number" && err.statusCode >= 500);
    if (unknown) return c.json({ booking: publicAir(record), pending: true }, 202);
    record.status = "FAILED";
    record.error = String(err?.message ?? err).slice(0, 300);
    await saveAir(c.env, record);
    return c.json({
      error: "The airline could not confirm this booking. If your card was charged, the hold is released automatically within a few business days. Please contact us.",
      code: "BOOKING_FAILED", requestId: err?.requestId, booking: publicAir(record),
    }, 422);
  }
});

// ── Customer booking view ────────────────────────────────────────────────────

airRoutes.get("/bookings/:ref", async (c) => {
  const tenantId = c.get("tenantId");
  const record = await loadAir(c.env, tenantId, c.req.param("ref"));
  if (!record || record.accessKey !== c.req.query("key")) return c.json({ error: "Booking not found" }, 404);
  const s = await loadStaySettings(c.env, tenantId);
  const stale = Date.now() - Date.parse(record.updatedAt) > 15_000;
  if (stale) { try { await refreshAir(c, record, s); } catch { /* show the saved record */ } }
  return c.json({ booking: publicAir(record) });
});
