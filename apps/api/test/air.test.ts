import test, { before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { Hono } from "hono";
import { createTestDb, type TestSql } from "./fixtures/d1-sqlite.js";
import { airRoutes } from "../src/routes/air.js";
import { staySettingsAdminRoutes, airAdminRoutes } from "../src/routes/admin/stays.js";
import { normalizeFlightSearch, normalizeFlightBooking, splitLegs } from "@biladibooking/suppliers";

const T = "air-tenant";
let db: any, pg: TestSql;
function memoryKv() {
  const store = new Map<string, string>();
  return {
    store,
    async get(k: string, t?: string) { const v = store.get(k); return v == null ? null : t === "json" ? JSON.parse(v) : v; },
    async put(k: string, v: string) { store.set(k, v); },
    async delete(k: string) { store.delete(k); },
  };
}
let env: any;
const pending: Promise<unknown>[] = [];
const ctx: any = { waitUntil: (p: Promise<unknown>) => { pending.push(p); }, passThroughOnException() {} };
const app = () => new Hono<any>()
  .use("*", async (c, next) => { c.set("db", db); c.set("tenantId", T); c.set("userRole", "SUPER_ADMIN"); await next(); })
  .route("/air", airRoutes).route("/admin/liteapi", staySettingsAdminRoutes).route("/admin/flights", airAdminRoutes);
async function call(method: string, path: string, body?: unknown) {
  const r = await app().request(path, { method, headers: { "Content-Type": "application/json", "cf-connecting-ip": "8.8.8.8" }, ...(body ? { body: JSON.stringify(body) } : {}) }, env, ctx);
  await Promise.all(pending.splice(0));
  return r;
}

const calls: { url: string; method: string; body: any }[] = [];
const realFetch = globalThis.fetch;
let responder: (url: string, method: string, body: any) => { status?: number; json?: unknown; hang?: boolean } = () => ({ json: {} });
function useFake() {
  globalThis.fetch = (async (input: any, init: any) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(init.body) : null;
    calls.push({ url, method: init?.method ?? "GET", body });
    const r = responder(url, init?.method ?? "GET", body);
    if (r.hang) { const e = new Error("aborted"); e.name = "AbortError"; throw e; }
    return new Response(JSON.stringify(r.json ?? {}), { status: r.status ?? 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
}
afterEach(() => { globalThis.fetch = realFetch; calls.length = 0; });

const d = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const seg = (key: string, o: string, dst: string, dep: string, arr: string, dir = "OUTBOUND") => ({
  segmentKey: key, stopCount: 0, originCode: o, destinationCode: dst, departureTime: dep, arrivalTime: arr, direction: dir,
  duration: { minutes: 120 }, flight: { marketingNumber: "100" },
  carrier: { marketingCode: "SV", marketingName: "Saudia", marketingLogo: "https://x/SV.png", operatingCode: "SV" },
});
const offerOf = (id: string, total: number, refundable = false) => ({
  offerId: id, expiration: "2099-01-01T00:00:00Z",
  pricing: { display: { total, base: total - 100, taxes: 100, fees: 0, currency: "SAR", perPassenger: { adult: { total }, child: { total: 0 }, infant: { total: 0 } } } },
  fare: { family: "Economy", seatsRemaining: 4 },
  baggage: { hasCarryOnBag: true, hasCheckedBag: true, included: [{ bagType: "checked", passengerType: "ADT", pieces: 1, weightKg: 23 }, { bagType: "cabin", passengerType: "ADT", pieces: 1, weightKg: 7 }] },
  terms: { refundable, changeable: true, summary: [{ level: "warning", message: "Change fee applies" }] },
});
const search = { legs: [{ origin: "RUH", destination: "JED", date: d(10) }], adults: 1, children: 0, infants: 0, cabinClass: "ECONOMY" };

before(async () => {
  ({ db, pg } = createTestDb());
  await pg.query(`INSERT INTO tenants (id, name, slug) VALUES ($1, 'Air', 'air')`, [T]);
});
async function configure(apiKey: string, flightsEnabled = true) {
  env = { SESSIONS_KV: memoryKv(), TENANT_CACHE_KV: memoryKv(), ENVIRONMENT: "test" };
  const r = await call("POST", "/admin/liteapi", { enabled: false, apiKey, profitPerBooking: 30, currency: "SAR", nationality: "SA", flightsEnabled, flightMarkupPercent: 0 });
  assert.equal(r.status, 200);
}

test("normalize: journeys sorted by cheapest offer; round trip split by direction; multi-city split by searched destinations", () => {
  const res = { data: [{ journeys: [
    { journeyKey: "j1", segments: [seg("a", "RUH", "JED", "2030-01-01T08:00:00", "2030-01-01T10:00:00")], offers: [offerOf("o1", 900), offerOf("o2", 700)] },
    { journeyKey: "j2", segments: [seg("b", "RUH", "DXB", "2030-01-01T06:00:00", "2030-01-01T07:00:00"), seg("c", "DXB", "JED", "2030-01-01T09:00:00", "2030-01-01T12:00:00")], offers: [offerOf("o3", 500)] },
  ] }] };
  const j = normalizeFlightSearch(res);
  assert.deepEqual(j.map((x) => x.journeyKey), ["j2", "j1"]);
  assert.equal(j[0].legs[0].stops, 1);
  assert.equal(j[1].offers[0].offerId, "o2", "cheapest fare option first");
  assert.equal(j[1].offers[0].baggage.checked, "1 × 23 kg");
  assert.equal(j[1].offers[0].baggage.cabin, "1 × 7 kg");

  const rt = splitLegs([seg("a", "RUH", "JED", "x", "y"), seg("b", "JED", "RUH", "x", "y", "INBOUND")].map((s: any) => ({ ...s, origin: s.originCode, destination: s.destinationCode, direction: s.direction, stops: 0, durationMin: 60, segments: [] })) as any);
  assert.equal(rt.length, 2);
  const mc = splitLegs([
    { origin: "RUH", destination: "JED", direction: "OUTBOUND", stops: 0, durationMin: 60 },
    { origin: "JED", destination: "MED", direction: "OUTBOUND", stops: 0, durationMin: 60 },
  ] as any, [{ origin: "RUH", destination: "JED" }, { origin: "JED", destination: "MED" }]);
  assert.equal(mc.length, 2);
});

test("normalize booking: PNRs from airlineLocators and order references, no duplicates", () => {
  const b = normalizeFlightBooking({ data: [{ booking: { bookingId: "b1", bookingRef: "FH-1", status: "confirmed",
    airlineLocators: [{ airlineCode: "SV", airlinePnr: "ABC123" }], order: { reference: { airlineBookings: [{ airlineCode: "SV", pnr: "ABC123" }, { airlineCode: "1G", pnr: "" }] } } } }] });
  assert.equal(b.status, "CONFIRMED");
  assert.deepEqual(b.pnrs, [{ airline: "SV", pnr: "ABC123" }]);
});

test("flights off: config disabled and search refused", async () => {
  await configure("sand_k", false);
  const cfg = await (await call("GET", "/air/config")).json() as any;
  assert.equal(cfg.enabled, false);
  assert.equal((await call("POST", "/air/search", search)).status, 503);
});

test("search: sends legs/passengers/currency; returns journeys", async () => {
  await configure("sand_k");
  useFake();
  responder = () => ({ json: { data: [{ journeys: [{ journeyKey: "j1", segments: [seg("a", "RUH", "JED", `${d(10)}T08:00:00`, `${d(10)}T10:00:00`)], offers: [offerOf("o1", 650)] }] }] } });
  const r = await call("POST", "/air/search", search);
  assert.equal(r.status, 200);
  const body = await r.json() as any;
  assert.equal(body.journeys.length, 1);
  assert.equal(body.journeys[0].offers[0].price.total, 650);
  assert.equal(body.checkoutAllowed, true);
  assert.match(calls[0].url, /api\.liteapi\.travel\/v3\.0\/flights\/rates$/);
  assert.equal(calls[0].body.currency, "SAR");
  assert.equal(calls[0].body.margin, undefined, "no margin override when markup is 0");
});

test("search validation: past date, same airports and too many infants are rejected", async () => {
  await configure("sand_k");
  assert.equal((await call("POST", "/air/search", { ...search, legs: [{ origin: "RUH", destination: "JED", date: d(-1) }] })).status, 400);
  assert.equal((await call("POST", "/air/search", { ...search, legs: [{ origin: "RUH", destination: "RUH", date: d(5) }] })).status, 400);
  assert.equal((await call("POST", "/air/search", { ...search, infants: 2 })).status, 400);
});

async function verifyAndPrebook(passengers: any[] = [{ type: "ADULT", firstName: "Ali", lastName: "Hassan", birthday: "1990-05-01", gender: "M", nationality: "SA", documentNumber: "A1234567", documentExpiry: d(900), documentIssueCountry: "SA" }]) {
  useFake();
  responder = (url) => {
    if (url.endsWith("/flights/verify")) return { json: { data: [{ journey: {
      expiration: "2099-01-01T00:00:00Z", pricing: { display: { total: 660, base: 560, taxes: 100, fees: 0, currency: "SAR" } }, fare: { family: "Economy" },
      bookingRequirements: { document: "required", documentTypes: ["passport"], nationality: "required" },
      segments: [seg("a", "RUH", "JED", `${d(10)}T08:00:00`, `${d(10)}T10:00:00`)], baggage: {}, terms: { refundable: false } },
      changes: { priceChanged: true, messages: ["Price changed"] } }] } };
    if (url.endsWith("/flights/prebooks")) return { json: { data: [{ prebookId: "pb-1", price: 665, currency: "SAR", transactionId: "tr_1", secretKey: "pi_1_secret_2", paymentTypes: ["TRANSACTION_ID"] }] } };
    if (url.endsWith("/flights/bookings")) return { json: { data: [{ booking: { bookingId: "bk-1", bookingRef: "FH-26X-1", status: "CONFIRMED", airlineLocators: [{ airlineCode: "SV", airlinePnr: "PNR001" }] } }] } };
    if (/\/flights\/bookings\/bk-1$/.test(url)) return { json: { data: [{ booking: { bookingId: "bk-1", bookingRef: "FH-26X-1", status: "CONFIRMED", airlineLocators: [{ airlineCode: "SV", airlinePnr: "PNR001" }] } }] } };
    return { status: 404, json: { error: { code: 404, message: "nope" } } };
  };
  const v = await call("POST", "/air/verify", { ...search, offerId: "offer-xyz-123" });
  assert.equal(v.status, 200);
  const vb = await v.json() as any;
  assert.equal(vb.price, 660);
  assert.equal(vb.changes.priceChanged, true);
  assert.equal(vb.requirements.document, "required");
  assert.equal(vb.offerId, undefined, "offer id stays on the server");
  return call("POST", "/air/prebook", { checkId: vb.checkId, contact: { firstName: "Ali", lastName: "Hassan", email: "ali@example.com", phoneCountryCode: "966", phoneNumber: "501234567" }, passengers });
}

test("full sandbox flow: verify → prebook (payment form) → book → booking page", async () => {
  await configure("sand_k");
  const p = await verifyAndPrebook();
  assert.equal(p.status, 201);
  const pb = await p.json() as any;
  assert.equal(pb.price, 665);
  assert.equal(pb.priceChanged, true);
  assert.equal(pb.payment.secretKey, "pi_1_secret_2");
  assert.equal(pb.payment.environment, "sandbox");
  const prebookCall = calls.find((x) => x.url.endsWith("/flights/prebooks"))!;
  assert.equal(prebookCall.body.usePaymentSdk, true);
  assert.equal(prebookCall.body.passengers[0].passengerType, 0);
  assert.equal(prebookCall.body.passengers[0].documentType, "passport");

  const b = await call("POST", "/air/book", { reference: pb.reference, key: pb.accessKey });
  assert.equal(b.status, 200);
  const bb = await b.json() as any;
  assert.equal(bb.booking.status, "CONFIRMED");
  assert.deepEqual(bb.booking.pnrs, [{ airline: "SV", pnr: "PNR001" }]);
  assert.equal(bb.booking.transactionId, undefined);
  const bookCall = calls.find((x) => x.url.endsWith("/flights/bookings"))!;
  assert.deepEqual(bookCall.body.payment, { method: "TRANSACTION_ID", transactionId: "tr_1" });
  assert.equal(bookCall.body.clientReference, pb.reference);

  // Second call (e.g. page reload after payment) does not book again.
  const n = calls.length;
  await call("POST", "/air/book", { reference: pb.reference, key: pb.accessKey });
  assert.equal(calls.length, n);

  assert.equal((await call("GET", `/air/bookings/${pb.reference}?key=wrong`)).status, 404);
  const g = await (await call("GET", `/air/bookings/${pb.reference}?key=${pb.accessKey}`)).json() as any;
  assert.equal(g.booking.liteapiBookingRef, "FH-26X-1");

  const admin = await (await call("GET", "/admin/flights")).json() as any;
  assert.equal(admin.bookings[0].reference, pb.reference);
  assert.equal(admin.bookings[0].accessKey, undefined);
});

test("prebook validation: passport required, child age, passenger count", async () => {
  await configure("sand_k");
  let r = await verifyAndPrebook([{ type: "ADULT", firstName: "Ali", lastName: "Hassan", birthday: "1990-05-01", gender: "M", nationality: "SA" }]);
  assert.equal(r.status, 400);
  r = await verifyAndPrebook([{ type: "ADULT", firstName: "Ali", lastName: "Hassan", birthday: d(-365 * 5), gender: "M", nationality: "SA", documentNumber: "A1234567", documentExpiry: d(900), documentIssueCountry: "SA" }]);
  assert.equal(r.status, 400, "a 5-year-old is not an adult");
  r = await verifyAndPrebook([]);
  assert.equal(r.status, 400);
});

test("production key: search works but checkout is refused (no real card payments yet)", async () => {
  await configure("prod_k");
  const r = await verifyAndPrebook();
  assert.equal(r.status, 403);
  assert.ok(!calls.some((x) => x.url.endsWith("/flights/prebooks")));
});

test("expired offer at verify → 410", async () => {
  await configure("sand_k");
  useFake();
  responder = () => ({ status: 404, json: { error: { code: 404, message: "offer not found" } } });
  const r = await call("POST", "/air/verify", { ...search, offerId: "offer-xyz-123" });
  assert.equal(r.status, 410);
});

test("book timeout keeps BOOKING; the booking page asks LiteAPI again (same prebook)", async () => {
  await configure("sand_k");
  const pb = await (await verifyAndPrebook()).json() as any;
  responder = (url) => (url.endsWith("/flights/bookings") ? { hang: true } : { json: {} });
  const b = await call("POST", "/air/book", { reference: pb.reference, key: pb.accessKey });
  assert.equal(b.status, 202);
  // Make the record look older than the refresh window, then the answer arrives.
  const k = [...env.TENANT_CACHE_KV.store.keys()].find((x: string) => x.startsWith("air_booking:"))!;
  const rec = JSON.parse(env.TENANT_CACHE_KV.store.get(k)); rec.updatedAt = "2000-01-01T00:00:00Z"; env.TENANT_CACHE_KV.store.set(k, JSON.stringify(rec));
  responder = (url) => (url.endsWith("/flights/bookings") ? { json: { data: [{ booking: { bookingId: "bk-9", status: "CONFIRMED" }, message: "a booking already exists for this prebookId" }] } } : { json: {} });
  const g = await (await call("GET", `/air/bookings/${pb.reference}?key=${pb.accessKey}`)).json() as any;
  assert.equal(g.booking.status, "CONFIRMED");
  assert.equal(g.booking.liteapiBookingId, "bk-9");
});

test("CREATED booking (never reached the airline) is sent again after a minute; PENDING_CONFIRMATION is only checked", async () => {
  await configure("sand_k");
  const pb = await (await verifyAndPrebook()).json() as any;
  responder = (url) => (url.endsWith("/flights/bookings") ? { json: { data: [{ booking: { bookingId: "bk-c", bookingRef: "FH-C", status: "CREATED" } }] } } : { json: {} });
  const b = await (await call("POST", "/air/book", { reference: pb.reference, key: pb.accessKey })).json() as any;
  assert.equal(b.booking.status, "PENDING_CHECK");
  assert.equal(b.booking.liteapiStatus, "CREATED");
  const k = [...env.TENANT_CACHE_KV.store.keys()].find((x: string) => x.startsWith("air_booking:"))!;
  const age = () => { const r = JSON.parse(env.TENANT_CACHE_KV.store.get(k)); r.updatedAt = r.lastBookAttemptAt = "2000-01-01T00:00:00Z"; env.TENANT_CACHE_KV.store.set(k, JSON.stringify(r)); };
  age();
  responder = (url) => (url.endsWith("/flights/bookings") ? { json: { data: [{ booking: { bookingId: "bk-c", status: "PENDING_CONFIRMATION" } }] } } : { json: {} });
  calls.length = 0;
  let g = await (await call("GET", `/air/bookings/${pb.reference}?key=${pb.accessKey}`)).json() as any;
  assert.ok(calls.some((x) => x.url.endsWith("/flights/bookings") && x.method === "POST"), "re-sent");
  assert.equal(g.booking.liteapiStatus, "PENDING_CONFIRMATION");
  age();
  responder = (url) => (/\/flights\/bookings\/bk-c$/.test(url) ? { json: { data: [{ booking: { bookingId: "bk-c", status: "CONFIRMED", airlineLocators: [{ airlineCode: "6E", airlinePnr: "Q1W2E3" }] } }] } } : { json: {} });
  calls.length = 0;
  g = await (await call("GET", `/air/bookings/${pb.reference}?key=${pb.accessKey}`)).json() as any;
  assert.ok(!calls.some((x) => x.method === "POST"), "not re-sent once it reached the airline");
  assert.equal(g.booking.status, "CONFIRMED");
  assert.equal(g.booking.pnrs[0].pnr, "Q1W2E3");
});
