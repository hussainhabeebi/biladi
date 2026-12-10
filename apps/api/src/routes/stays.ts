// Hotel stays via LiteAPI (Nuitée) — website API.
//
//   GET  /api/stays/config                 is LiteAPI on? sandbox? can the website book?
//   POST /api/stays/search                 city search → hotels with the cheapest price
//   POST /api/stays/hotel                  one hotel: details + room offers
//   POST /api/stays/prebook                confirm an offer's availability and final price
//   POST /api/stays/book                   book a prebooked offer (sandbox only for now)
//   GET  /api/stays/bookings/:ref?key=     the customer's booking (refreshed from LiteAPI)
//
// Prices are LiteAPI net + BILADI profit (lib/stays.ts). Every LiteAPI call is written to
// Admin → API Logs with supplier LITEAPI.

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import {
  LITEAPI_NO_AVAILABILITY, normalizeBooking, normalizeHotelOffers, normalizePrebook, normalizeStaySearch,
  type LiteApiExchange,
} from "@biladibooking/suppliers";
import type { Env, Variables } from "../types.js";
import {
  bookingAllowed, cityAliases, loadPrebook, loadStay, loadStaySettings, loggedStay, newAccessKey, newStayReference,
  publicStay, savePrebook, saveStay, sellPrice, stayClient, stayMode, type StayRecord,
} from "../lib/stays.js";

export const stayRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const room = z.object({
  adults:    z.number().int().min(1).max(8),
  childAges: z.array(z.number().int().min(0).max(17)).max(4).default([]),
});
const stay = {
  checkIn:     date,
  checkOut:    date,
  rooms:       z.array(room).min(1).max(5),
  nationality: z.string().length(2).toUpperCase().optional(),
};
const checkDates = (b: { checkIn: string; checkOut: string }) => {
  const today = new Date().toISOString().slice(0, 10);
  return b.checkIn >= today && b.checkOut > b.checkIn
    && (Date.parse(b.checkOut) - Date.parse(b.checkIn)) / 86_400_000 <= 30;
};
const occupancies = (rooms: { adults: number; childAges: number[] }[]) =>
  rooms.map((r) => ({ adults: r.adults, ...(r.childAges.length ? { children: r.childAges } : {}) }));

function invalid(result: any, c: any) {
  if (!result.success) return c.json({ error: "Please check the dates, guests and destination.", code: "INVALID_REQUEST" }, 400);
}

function stayError(c: any, err: any, fallback: string) {
  const code = String(err?.code ?? "");
  if (code === LITEAPI_NO_AVAILABILITY) return c.json({ error: "No rooms are available for these dates. Please try other dates or another room.", code: "NO_AVAILABILITY", requestId: err?.requestId }, 409);
  if (code === "TIMEOUT") return c.json({ error: "The hotel system is slow to answer. Please try again.", code: "TIMEOUT", requestId: err?.requestId }, 504);
  if (code === "NOT_CONFIGURED") return c.json({ error: "Hotel booking is not available yet.", code: "NOT_CONFIGURED" }, 503);
  // Sandbox: show LiteAPI's own reason so the cause is visible without opening the logs.
  const detail = c.get("staySandbox") && err?.message ? ` (${code || "ERROR"}: ${String(err.message).slice(0, 200)})` : code ? ` (${code})` : "";
  return c.json({ error: fallback + detail, code: code || "LITEAPI_ERROR", requestId: err?.requestId }, 502);
}

async function settingsOr503(c: any) {
  const s = await loadStaySettings(c.env, c.get("tenantId"));
  if (!s.enabled || !s.apiKey) return { s, res: c.json({ error: "Hotel booking is not available yet.", code: "NOT_ENABLED" }, 503) };
  c.set("staySandbox", stayMode(s) === "SANDBOX");
  return { s, res: null };
}

// ── Config ────────────────────────────────────────────────────────────────────

stayRoutes.get("/config", async (c) => {
  const s = await loadStaySettings(c.env, c.get("tenantId"));
  return c.json({
    enabled: s.enabled && Boolean(s.apiKey), mode: stayMode(s), bookingAllowed: bookingAllowed(s),
    currency: s.currency, nationality: s.nationality,
  });
});

// ── Search (results page: cheapest offer per hotel) ───────────────────────────

stayRoutes.post("/search", zValidator("json", z.object({
  city: z.string().trim().min(2).max(60), countryCode: z.string().length(2).toUpperCase(), ...stay,
}).refine(checkDates), invalid), async (c) => {
  const b = c.req.valid("json");
  const { s, res } = await settingsOr503(c); if (res) return res;
  const sink: LiteApiExchange[] = [];
  const client = stayClient(s, sink);
  try {
    let hotels: ReturnType<typeof normalizeStaySearch> = [];
    let usedCity = b.city;
    for (const cityName of cityAliases(b.city)) {         // e.g. Makkah → "Mecca", then "Makkah"
      usedCity = cityName;
      try {
        const raw = await loggedStay(c, "hotels/rates (search)", { cityName, countryCode: b.countryCode, checkIn: b.checkIn, checkOut: b.checkOut, rooms: b.rooms.length }, sink,
          () => client.searchRates({
            checkin: b.checkIn, checkout: b.checkOut, currency: s.currency, guestNationality: b.nationality ?? s.nationality,
            occupancies: occupancies(b.rooms), cityName, countryCode: b.countryCode, maxRatesPerHotel: b.rooms.length, limit: 200, timeoutSeconds: 8,
          }), (r) => ({ hotels: r.data?.length ?? 0 }));
        hotels = normalizeStaySearch(raw);
      } catch (err: any) {
        if (String(err?.code) !== LITEAPI_NO_AVAILABILITY) throw err;
      }
      if (hotels.length) break;
    }
    return c.json({
      city: usedCity, currency: s.currency, sandbox: stayMode(s) === "SANDBOX",
      hotels: hotels.map(({ cheapest, ...h }) => ({ ...h, price: sellPrice(cheapest!.netPrice, s), currency: cheapest!.currency || s.currency,
        refundable: cheapest!.cancellation.refundable, boardName: cheapest!.boardName })),
    });
  } catch (err) {
    return stayError(c, err, "Hotel search failed. Please try again.");
  }
});

// ── One hotel: content + all room offers ─────────────────────────────────────

stayRoutes.post("/hotel", zValidator("json", z.object({ hotelId: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/), ...stay }).refine(checkDates), invalid), async (c) => {
  const b = c.req.valid("json");
  const { s, res } = await settingsOr503(c); if (res) return res;
  const sink: LiteApiExchange[] = [];
  const client = stayClient(s, sink);
  try {
    const [details, rates] = await Promise.all([
      loggedStay(c, "data/hotel", { hotelId: b.hotelId }, sink, () => client.hotelDetails(b.hotelId)).catch(() => ({ data: null })),
      loggedStay(c, "hotels/rates (hotel)", { hotelId: b.hotelId, checkIn: b.checkIn, checkOut: b.checkOut, rooms: b.rooms.length }, sink,
        () => client.searchRates({
          checkin: b.checkIn, checkout: b.checkOut, currency: s.currency, guestNationality: b.nationality ?? s.nationality,
          occupancies: occupancies(b.rooms), hotelIds: [b.hotelId], maxRatesPerHotel: 60, roomMapping: true, timeoutSeconds: 12,
        }), (r) => ({ offers: r.data?.[0]?.roomTypes?.length ?? 0 }))
        .catch((err: any) => { if (String(err?.code) === LITEAPI_NO_AVAILABILITY) return { data: [] }; throw err; }),
    ]);
    const d: any = details?.data ?? {};
    const offers = normalizeHotelOffers(rates).slice(0, 40);
    return c.json({
      currency: s.currency, sandbox: stayMode(s) === "SANDBOX", bookingAllowed: bookingAllowed(s),
      hotel: {
        hotelId: b.hotelId, name: d.name ?? null, address: d.address ?? null, city: d.city ?? null,
        stars: d.starRating ?? null, rating: d.rating ?? null, reviewCount: d.reviewCount ?? null,
        description: typeof d.hotelDescription === "string" ? d.hotelDescription.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1500) : null,
        importantInfo: typeof d.hotelImportantInformation === "string" ? d.hotelImportantInformation.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 800) : null,
        checkinFrom: d.checkinCheckoutTimes?.checkin_start ?? null, checkoutBy: d.checkinCheckoutTimes?.checkout ?? null,
        photos: (Array.isArray(d.hotelImages) ? d.hotelImages : []).sort((a: any, z: any) => Number(z.defaultImage === true) - Number(a.defaultImage === true) || (a.order ?? 0) - (z.order ?? 0))
          .map((i: any) => i.urlHd || i.url).filter(Boolean).slice(0, 8),
        facilities: (Array.isArray(d.hotelFacilities) ? d.hotelFacilities : []).map(String).slice(0, 16),
        latitude: d.location?.latitude ?? null, longitude: d.location?.longitude ?? null,
      },
      offers: offers.map(({ netPrice, ...o }) => ({ ...o, price: sellPrice(netPrice, s), currency: o.currency || s.currency })),
    });
  } catch (err) {
    return stayError(c, err, "Could not load this hotel. Please try again.");
  }
});

// ── Prebook: confirm availability + final price ──────────────────────────────

stayRoutes.post("/prebook", zValidator("json", z.object({
  offerId: z.string().min(10).max(4000), hotelId: z.string().min(2).max(40), hotelName: z.string().max(200).default(""), ...stay,
}).refine(checkDates), invalid), async (c) => {
  const b = c.req.valid("json");
  const { s, res } = await settingsOr503(c); if (res) return res;
  const sink: LiteApiExchange[] = [];
  const client = stayClient(s, sink);
  try {
    const raw = await loggedStay(c, "rates/prebook", { hotelId: b.hotelId, checkIn: b.checkIn, checkOut: b.checkOut }, sink,
      () => client.prebook(b.offerId), (r) => ({ prebookId: r.data?.prebookId, price: r.data?.price, currency: r.data?.currency }));
    const p = normalizePrebook(raw);
    const ctx = {
      prebookId: p.prebookId, hotelId: b.hotelId, hotelName: b.hotelName, checkin: b.checkIn, checkout: b.checkOut,
      rooms: b.rooms, netPrice: p.netPrice, sellPrice: sellPrice(p.netPrice, s), currency: p.currency || s.currency,
      roomNames: p.offer?.roomNames ?? [], boardName: p.offer?.boardName ?? "", refundable: p.offer?.cancellation.refundable ?? false,
      freeUntil: p.offer?.cancellation.freeUntil ?? null, createdAt: new Date().toISOString(),
    };
    await savePrebook(c.env, c.get("tenantId"), ctx);
    return c.json({
      prebookId: p.prebookId, price: ctx.sellPrice, currency: ctx.currency, roomNames: ctx.roomNames, boardName: ctx.boardName,
      cancellation: p.offer?.cancellation ?? null, payAtHotel: p.offer?.payAtHotel ?? [],
      changes: { pricePercent: p.priceChangedPercent, cancellation: p.cancellationChanged, board: p.boardChanged },
      termsAndConditions: p.termsAndConditions, sandbox: stayMode(s) === "SANDBOX", bookingAllowed: bookingAllowed(s),
    });
  } catch (err) {
    return stayError(c, err, "This room could not be confirmed. Please choose it again.");
  }
});

// ── Book (sandbox only until customer payment exists) ─────────────────────────

const BOOK_PER_IP_HOUR = 10;
const person = { firstName: z.string().trim().min(1).max(60), lastName: z.string().trim().min(1).max(60) };

stayRoutes.post("/book", zValidator("json", z.object({
  prebookId: z.string().min(1).max(200),
  holder: z.object({ ...person, email: z.string().trim().email().max(120), phone: z.string().trim().min(6).max(24) }),
  guests: z.array(z.object({ ...person, remarks: z.string().max(300).optional() })).min(1).max(5),
}), invalid), async (c) => {
  const b = c.req.valid("json");
  const tenantId = c.get("tenantId");
  const { s, res } = await settingsOr503(c); if (res) return res;
  if (!bookingAllowed(s)) {
    return c.json({ error: "Online hotel payment is not available yet. Please contact us to book this hotel.", code: "PAYMENT_NOT_AVAILABLE" }, 403);
  }
  const ctx = await loadPrebook(c.env, tenantId, b.prebookId);
  if (!ctx) return c.json({ error: "This room hold has expired. Please choose the room again.", code: "PREBOOK_EXPIRED" }, 410);
  if (b.guests.length !== ctx.rooms.length) return c.json({ error: "Please enter one main guest for each room.", code: "INVALID_REQUEST" }, 400);

  const ip = c.req.header("cf-connecting-ip") ?? c.req.header("x-forwarded-for") ?? "x";
  const rlKey = `stay_book_rl:${tenantId}:${ip}:${new Date().toISOString().slice(0, 13)}`;
  const used = Number(await c.env.SESSIONS_KV.get(rlKey).catch(() => null) ?? 0);
  if (used >= BOOK_PER_IP_HOUR) return c.json({ error: "Too many booking attempts. Please try again later.", code: "RATE_LIMITED" }, 429);
  c.executionCtx.waitUntil(c.env.SESSIONS_KV.put(rlKey, String(used + 1), { expirationTtl: 3700 }).catch(() => {}));

  const now = new Date().toISOString();
  const record: StayRecord = {
    reference: newStayReference(), accessKey: newAccessKey(), tenantId, sandbox: stayMode(s) === "SANDBOX",
    status: "PENDING_CHECK", liteapiBookingId: null, hotelConfirmationCode: null,
    hotelId: ctx.hotelId, hotelName: ctx.hotelName, checkin: ctx.checkin, checkout: ctx.checkout, rooms: ctx.rooms,
    roomNames: ctx.roomNames, boardName: ctx.boardName, refundable: ctx.refundable, freeUntil: ctx.freeUntil,
    netPrice: ctx.netPrice, sellPrice: ctx.sellPrice, currency: ctx.currency,
    holder: b.holder, guests: b.guests.map((g, i) => ({ occupancyNumber: i + 1, firstName: g.firstName, lastName: g.lastName })),
    createdAt: now, updatedAt: now,
  };
  await saveStay(c.env, record, true);   // saved before booking: a lost answer can still be resolved

  const sink: LiteApiExchange[] = [];
  const client = stayClient(s, sink);
  try {
    const raw = await loggedStay(c, "rates/book", { reference: record.reference, hotelId: ctx.hotelId, rooms: ctx.rooms.length, sandbox: record.sandbox }, sink,
      () => client.book({
        prebookId: b.prebookId, clientReference: record.reference, holder: b.holder,
        guests: b.guests.map((g, i) => ({ occupancyNumber: i + 1, firstName: g.firstName, lastName: g.lastName, email: b.holder.email, phone: b.holder.phone, ...(g.remarks ? { remarks: g.remarks } : {}) })),
      }), (r) => ({ bookingId: r.data?.bookingId, status: r.data?.status }));
    const bk = normalizeBooking(raw.data);
    Object.assign(record, {
      status: bk.status === "CONFIRMED" ? "CONFIRMED" : bk.status === "CANCELLED" ? "CANCELLED" : "PENDING_CHECK",
      liteapiBookingId: bk.bookingId, hotelConfirmationCode: bk.hotelConfirmationCode, hotelName: bk.hotelName ?? record.hotelName,
    });
    await saveStay(c.env, record);
    return c.json({ reference: record.reference, accessKey: record.accessKey, booking: publicStay(record) }, 201);
  } catch (err: any) {
    // A timeout or lost answer does NOT mean failure: keep PENDING_CHECK; GET resolves it by reference.
    const unknown = ["TIMEOUT", "NETWORK_ERROR"].includes(String(err?.code)) || (typeof err?.statusCode === "number" && err.statusCode >= 500);
    if (!unknown) { record.status = "FAILED"; record.error = String(err?.message ?? err).slice(0, 300); await saveStay(c.env, record); return stayError(c, err, "The hotel could not confirm this booking. You have not been charged."); }
    return c.json({ reference: record.reference, accessKey: record.accessKey, booking: publicStay(record), pending: true }, 202);
  }
});

// ── Customer booking view ────────────────────────────────────────────────────

stayRoutes.get("/bookings/:ref", async (c) => {
  const tenantId = c.get("tenantId");
  const record = await loadStay(c.env, tenantId, c.req.param("ref"));
  if (!record || record.accessKey !== c.req.query("key")) return c.json({ error: "Booking not found" }, 404);
  if (record.status === "PENDING_CHECK" || record.status === "CONFIRMED") {
    const s = await loadStaySettings(c.env, tenantId);
    if (s.apiKey) {
      const sink: LiteApiExchange[] = [];
      const client = stayClient(s, sink);
      try {
        const raw = record.liteapiBookingId
          ? (await loggedStay(c, "bookings (detail)", { reference: record.reference }, sink, () => client.getBooking(record.liteapiBookingId!))).data
          : (await loggedStay(c, "bookings (by reference)", { reference: record.reference }, sink, () => client.findByClientReference(record.reference))).data?.[0];
        if (raw) {
          const bk = normalizeBooking(raw);
          record.liteapiBookingId = bk.bookingId;
          record.hotelConfirmationCode = bk.hotelConfirmationCode ?? record.hotelConfirmationCode;
          record.status = bk.status === "CONFIRMED" ? "CONFIRMED" : bk.status.startsWith("CANCEL") ? "CANCELLED" : record.status;
          await saveStay(c.env, record);
        }
      } catch { /* show the saved record */ }
    }
  }
  return c.json({ booking: publicStay(record) });
});
