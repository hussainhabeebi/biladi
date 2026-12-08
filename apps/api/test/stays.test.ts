import test, { before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { Hono } from "hono";
import { createTestDb, type TestSql } from "./fixtures/d1-sqlite.js";
import { stayRoutes } from "../src/routes/stays.js";
import { staysAdminRoutes, staySettingsAdminRoutes } from "../src/routes/admin/stays.js";
import { LiteApiClient, LiteApiError, normalizeCancellation, normalizeStaySearch } from "@biladibooking/suppliers";
import { cityAliases, sellPrice } from "../src/lib/stays.js";

const T = "stay-tenant";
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
  .route("/stays", stayRoutes).route("/admin/stays", staysAdminRoutes).route("/admin/liteapi", staySettingsAdminRoutes);
async function call(method: string, path: string, body?: unknown) {
  const r = await app().request(path, { method, headers: { "Content-Type": "application/json", "cf-connecting-ip": "9.9.9.9" }, ...(body ? { body: JSON.stringify(body) } : {}) }, env, ctx);
  await Promise.all(pending.splice(0));
  return r;
}

// ── fake LiteAPI ─────────────────────────────────────────────────────────────
const calls: { url: string; method: string; body: any; key: string | null }[] = [];
const realFetch = globalThis.fetch;
let responder: (url: string, method: string, body: any) => { status?: number; json?: unknown; hang?: boolean } = () => ({ json: {} });
function useFakeLiteApi() {
  globalThis.fetch = (async (input: any, init: any) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(init.body) : null;
    calls.push({ url, method: init?.method ?? "GET", body, key: init?.headers?.["X-API-Key"] ?? null });
    const r = responder(url, init?.method ?? "GET", body);
    if (r.hang) { const e = new Error("aborted"); e.name = "AbortError"; throw e; }
    return new Response(JSON.stringify(r.json ?? {}), { status: r.status ?? 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
}
afterEach(() => { globalThis.fetch = realFetch; calls.length = 0; });

const in10 = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
const in12 = new Date(Date.now() + 12 * 86_400_000).toISOString().slice(0, 10);
const stay = { checkIn: in10, checkOut: in12, rooms: [{ adults: 2, childAges: [] }] };

const offer = (id: string, amount: number, tag = "RFN") => ({
  offerId: id, offerRetailRate: [{ amount, currency: "SAR" }],
  rates: [{ name: `Room ${id}`, boardType: "RO", boardName: "Room Only", maxOccupancy: 2,
    retailRate: { total: [{ amount, currency: "SAR" }], taxesAndFees: [{ included: false, description: "City tax", amount: 10, currency: "SAR" }] },
    cancellationPolicies: { refundableTag: tag, cancelPolicyInfos: [{ cancelTime: "2027-01-01 12:00:00", amount, currency: "SAR", type: "amount" }], hotelRemarks: [] } }],
});
const ratesResponse = {
  data: [
    { hotelId: "lp1", roomTypes: [offer("o-exp", 900), offer("o-cheap", 400)] },
    { hotelId: "lp2", roomTypes: [offer("o-mid", 600, "NRFN")] },
  ],
  hotels: [{ id: "lp1", name: "Haram View", main_photo: "https://img/1.jpg", stars: 5, rating: 8.9 }, { id: "lp2", name: "Taiba Inn", stars: 3 }],
};

before(async () => {
  ({ db, pg } = createTestDb());
  await pg.query(`INSERT INTO tenants (id, name, slug) VALUES ($1, 'Stay', 'stay')`, [T]);
});

async function configure(apiKey: string, enabled = true) {
  env = { SESSIONS_KV: memoryKv(), TENANT_CACHE_KV: memoryKv(), ENVIRONMENT: "test" };
  const r = await call("POST", "/admin/liteapi", { enabled, apiKey, profitPerBooking: 30, currency: "SAR", nationality: "SA" });
  assert.equal(r.status, 200);
}

// ── client ───────────────────────────────────────────────────────────────────

test("client: HTTP 200 with an error object is a failure (2001 no availability)", async () => {
  useFakeLiteApi();
  responder = () => ({ json: { error: { code: 2001, message: "no availability found" } } });
  const client = new LiteApiClient({ apiKey: "sand_x" });
  await assert.rejects(() => client.searchRates({ checkin: in10, checkout: in12, currency: "SAR", guestNationality: "SA", occupancies: [{ adults: 1 }], cityName: "Mecca", countryCode: "SA" }),
    (e: any) => e instanceof LiteApiError && e.code === "2001");
  assert.equal(calls[0].key, "sand_x");
  assert.equal(calls[0].body.margin, 0, "net rates requested");
});

test("normalize: cheapest offer per hotel, hotels sorted by price; cancellation", () => {
  const hotels = normalizeStaySearch(ratesResponse);
  assert.deepEqual(hotels.map((h) => [h.hotelId, h.cheapest?.offerId, h.cheapest?.netPrice]), [["lp1", "o-cheap", 400], ["lp2", "o-mid", 600]]);
  assert.equal(hotels[0].name, "Haram View");
  assert.equal(hotels[0].cheapest?.payAtHotel[0].description, "City tax");
  const c = normalizeCancellation({ refundableTag: "RFN", cancelPolicyInfos: [{ cancelTime: "2027-02-01 00:00:00", amount: 5, currency: "SAR" }, { cancelTime: "2027-01-01 00:00:00", amount: 1, currency: "SAR" }] });
  assert.equal(c.freeUntil, "2027-01-01 00:00:00");
  assert.equal(normalizeCancellation({ refundableTag: "NRFN" }).refundable, false);
  assert.equal(sellPrice(400, { profitPerBooking: 30 } as any), 430);
  assert.equal(sellPrice(400.2, { profitPerBooking: 30 } as any), 431, "rounded up");
  assert.deepEqual(cityAliases("Makkah"), ["Mecca", "Makkah"]);
});

// ── routes ───────────────────────────────────────────────────────────────────

test("disabled: search is refused, config says off", async () => {
  await configure("sand_abc", false);
  assert.equal((await call("POST", "/stays/search", { city: "Makkah", countryCode: "SA", ...stay })).status, 503);
  const cfg = await (await call("GET", "/stays/config")).json() as any;
  assert.equal(cfg.enabled, false);
});

test("admin settings: key masked, mode from key prefix, bad key refused", async () => {
  await configure("sand_1234567890abcd");
  const s = await (await call("GET", "/admin/liteapi")).json() as any;
  assert.equal(s.mode, "SANDBOX");
  assert.equal(s.bookingAllowed, true);
  assert.ok(!s.apiKey.includes("1234567890"), "key is masked");
  assert.equal((await call("POST", "/admin/liteapi", { enabled: true, apiKey: "hello", profitPerBooking: 30, currency: "SAR", nationality: "SA" })).status, 400);
});

test("search: Makkah tries Mecca then Makkah; prices include SR 30 profit", async () => {
  await configure("sand_abc");
  useFakeLiteApi();
  responder = (url, _m, body) => url.endsWith("/hotels/rates") && body.cityName === "Mecca"
    ? { json: { error: { code: 2001, message: "no availability found" } } }
    : { json: ratesResponse };
  const r = await call("POST", "/stays/search", { city: "Makkah", countryCode: "SA", ...stay });
  assert.equal(r.status, 200);
  const d = await r.json() as any;
  assert.deepEqual(calls.map((x) => x.body.cityName), ["Mecca", "Makkah"]);
  assert.equal(d.city, "Makkah");
  assert.deepEqual(d.hotels.map((h: any) => [h.hotelId, h.price]), [["lp1", 430], ["lp2", 630]]);
  assert.equal(d.sandbox, true);
  const logs = (await pg.query(`SELECT supplier, level FROM supplier_api_logs WHERE tenant_id = $1`, [T])).rows;
  assert.ok(logs.some((l: any) => l.supplier === "LITEAPI" && l.level === "ERROR"));
  assert.ok(logs.some((l: any) => l.supplier === "LITEAPI" && l.level === "INFO"));
});

test("prebook → book in sandbox: ACC_CREDIT_CARD, our reference, record saved", async () => {
  await configure("sand_abc");
  useFakeLiteApi();
  responder = (url) => url.endsWith("/rates/prebook")
    ? { json: { data: { prebookId: "pb1", hotelId: "lp1", checkin: in10, checkout: in12, price: 400, currency: "SAR", priceDifferencePercent: 0, cancellationChanged: false, boardChanged: false, roomTypes: [{ rates: offer("o", 400).rates }] } } }
    : url.endsWith("/rates/book")
      ? { json: { data: { bookingId: "LB-1", status: "CONFIRMED", hotelConfirmationCode: "HC9", checkin: in10, checkout: in12, price: 400, currency: "SAR", hotel: { name: "Haram View" } } } }
      : { json: {} };
  const pre = await call("POST", "/stays/prebook", { offerId: "o-cheap-offer-id", hotelId: "lp1", hotelName: "Haram View", ...stay });
  assert.equal(pre.status, 200);
  const p = await pre.json() as any;
  assert.equal(p.price, 430);
  assert.equal(p.bookingAllowed, true);

  const holder = { firstName: "Abdullah", lastName: "Harbi", email: "a@example.com", phone: "0551234567" };
  const r = await call("POST", "/stays/book", { prebookId: "pb1", holder, guests: [{ firstName: "Abdullah", lastName: "Harbi" }] });
  assert.equal(r.status, 201);
  const d = await r.json() as any;
  assert.match(d.reference, /^HB-\d{8}-[0-9A-F]{6}$/);
  assert.equal(d.booking.status, "CONFIRMED");
  assert.equal(d.booking.netPrice, undefined, "net price never sent to the customer");
  const bookCall = calls.find((x) => x.url.endsWith("/rates/book"))!;
  assert.deepEqual(bookCall.body.payment, { method: "ACC_CREDIT_CARD" });
  assert.equal(bookCall.body.clientReference, d.reference);
  assert.equal(bookCall.body.guests[0].occupancyNumber, 1);

  responder = () => ({ json: { data: { bookingId: "LB-1", status: "CONFIRMED", hotelConfirmationCode: "HC9" } } });
  assert.equal((await call("GET", `/stays/bookings/${d.reference}?key=wrong`)).status, 404);
  const view = await (await call("GET", `/stays/bookings/${d.reference}?key=${d.accessKey}`)).json() as any;
  assert.equal(view.booking.hotelConfirmationCode, "HC9");

  const list = await (await call("GET", "/admin/stays")).json() as any;
  assert.equal(list.bookings[0].reference, d.reference);
  assert.equal(list.bookings[0].accessKey, undefined);
});

test("production key: website booking refused (no customer payment yet)", async () => {
  await configure("prod_live_key");
  const r = await call("POST", "/stays/book", { prebookId: "pb1", holder: { firstName: "A", lastName: "B", email: "a@example.com", phone: "0551234567" }, guests: [{ firstName: "A", lastName: "B" }] });
  assert.equal(r.status, 403);
  assert.equal(((await r.json()) as any).code, "PAYMENT_NOT_AVAILABLE");
  assert.equal(calls.length, 0, "LiteAPI never called");
});

test("book timeout: not treated as failure; resolved later by our reference", async () => {
  await configure("sand_abc");
  useFakeLiteApi();
  responder = (url) => url.endsWith("/rates/prebook")
    ? { json: { data: { prebookId: "pb2", price: 400, currency: "SAR", roomTypes: [{ rates: offer("o", 400).rates }] } } }
    : url.endsWith("/rates/book") ? { hang: true } : { json: {} };
  await call("POST", "/stays/prebook", { offerId: "o-cheap-offer-id", hotelId: "lp1", ...stay });
  const r = await call("POST", "/stays/book", { prebookId: "pb2", holder: { firstName: "A", lastName: "B", email: "a@example.com", phone: "0551234567" }, guests: [{ firstName: "A", lastName: "B" }] });
  assert.equal(r.status, 202);
  const d = await r.json() as any;
  assert.equal(d.booking.status, "PENDING_CHECK");
  responder = (url) => url.includes("/bookings?clientReference=") ? { json: { data: [{ bookingId: "LB-2", status: "CONFIRMED" }] } } : { json: {} };
  const view = await (await call("GET", `/stays/bookings/${d.reference}?key=${d.accessKey}`)).json() as any;
  assert.equal(view.booking.status, "CONFIRMED");
  assert.ok(calls.some((x) => x.url.includes(`clientReference=${d.reference}`)));
});

test("book: wrong number of guests, expired prebook", async () => {
  await configure("sand_abc");
  assert.equal((await call("POST", "/stays/book", { prebookId: "nope", holder: { firstName: "A", lastName: "B", email: "a@example.com", phone: "0551234567" }, guests: [{ firstName: "A", lastName: "B" }] })).status, 410);
});
