import test, { before } from "node:test";
import assert from "node:assert/strict";
import { Hono } from "hono";
import { createTestDb, type TestSql } from "./fixtures/d1-sqlite.js";
import { enquiryRoutes, enquiryMessage } from "../src/routes/enquiries.js";

const T = "enquiry-tenant";
let db: any, pg: TestSql;
function memoryKv() {
  const store = new Map<string, string>();
  return {
    store,
    async get(k: string) { return store.get(k) ?? null; },
    async put(k: string, v: string) { store.set(k, v); },
    async delete(k: string) { store.delete(k); },
  };
}
const env: any = { SESSIONS_KV: memoryKv(), ENVIRONMENT: "test" };
const pending: Promise<unknown>[] = [];
const ctx: any = { waitUntil: (p: Promise<unknown>) => { pending.push(p); }, passThroughOnException() {} };
const app = new Hono<any>()
  .use("*", async (c, next) => { c.set("db", db); c.set("tenantId", T); await next(); })
  .route("/enquiries", enquiryRoutes);
async function send(body: unknown, ip = "5.5.5.5") {
  const r = await app.request("/enquiries", {
    method: "POST", headers: { "Content-Type": "application/json", "cf-connecting-ip": ip }, body: JSON.stringify(body),
  }, env, ctx);
  await Promise.all(pending.splice(0));
  return r;
}
const rows = async () => (await pg.query(`SELECT type, message, contact_email, contact_phone, status, booking_id, user_id FROM support_requests WHERE tenant_id = $1 ORDER BY created_at`, [T])).rows;

const umrah = {
  service: "UMRAH_HOTEL", name: "Abdullah Al-Harbi", phone: "+966 55 123 4567", email: "abdullah@example.com",
  preferredContact: "WHATSAPP", details: { City: "Makkah", "Check-in": "2026-12-20", "Check-out": "2026-12-24", Guests: "4" },
  message: "Walking distance to the Haram, please.",
};

before(async () => {
  ({ db, pg } = createTestDb());
  await pg.query(`INSERT INTO tenants (id, name, slug) VALUES ($1, 'Enquiry', 'enquiry')`, [T]);
});

test("a guest enquiry is saved as an open support request staff can read", async () => {
  const r = await send(umrah);
  assert.equal(r.status, 201);
  const d = await r.json() as any;
  assert.equal(d.ok, true);
  assert.match(d.reference, /^BB-[0-9A-F]{8}$/);
  const [row] = await rows();
  assert.equal(row.type, "ENQUIRY_UMRAH_HOTEL");
  assert.equal(row.status, "OPEN");
  assert.equal(row.contact_phone, "+966 55 123 4567");
  assert.equal(row.contact_email, "abdullah@example.com");
  assert.equal(row.booking_id, null);
  assert.equal(row.user_id, null);
  assert.match(row.message, /Umrah hotels/);
  assert.match(row.message, /Name: Abdullah Al-Harbi/);
  assert.match(row.message, /Check-in: 2026-12-20/);
  assert.match(row.message, /Preferred contact: WhatsApp/);
  assert.match(row.message, /Walking distance to the Haram/);
});

test("checks name, mobile number, email and service", async () => {
  assert.equal((await send({ ...umrah, name: "A" })).status, 400);
  assert.equal((await send({ ...umrah, phone: "12345" })).status, 400);
  assert.equal((await send({ ...umrah, email: "not-an-email" })).status, 400);
  assert.equal((await send({ ...umrah, service: "SPACE_TRAVEL" })).status, 400);
  const bad = await send({ ...umrah, phone: "abc" });
  assert.match(((await bad.json()) as any).error, /mobile/i);
  assert.equal((await send({ service: "VISA", name: "Sara", phone: "0551234567", email: "" })).status, 201);
});

test("the hidden honeypot field: looks accepted, nothing saved", async () => {
  const before = (await rows()).length;
  const r = await send({ ...umrah, website: "http://spam.example" }, "6.6.6.6");
  assert.equal(r.status, 201);
  assert.equal((await rows()).length, before);
});

test("at most 8 enquiries per network per hour", async () => {
  for (let i = 0; i < 8; i++) assert.equal((await send({ ...umrah, service: "TRANSFER" }, "7.7.7.7")).status, 201);
  assert.equal((await send({ ...umrah, service: "TRANSFER" }, "7.7.7.7")).status, 429);
  assert.equal((await send({ ...umrah, service: "TRANSFER" }, "8.8.8.8")).status, 201);
});

test("message text skips empty details", () => {
  const m = enquiryMessage({ service: "CAR_RENTAL", name: "Omar", phone: "0551234567", details: { "Car type": "SUV", Driver: "" } });
  assert.equal(m, "New enquiry: Car rental\nName: Omar\nMobile: 0551234567\nCar type: SUV");
});
