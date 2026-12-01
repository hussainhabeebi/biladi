import test, { before } from "node:test";
import assert from "node:assert/strict";
import { Hono } from "hono";
import { createTestDb, type TestSql } from "./fixtures/d1-sqlite.js";
import { customerPaymentRoutes } from "../src/routes/customer-payments.js";

const T = "pay-tenant";
let db: any, pg: TestSql;
const app = (userId: string | null, role = "CUSTOMER") => new Hono<any>()
  .use("*", async (c, next) => { c.set("db", db); c.set("tenantId", T); c.set("userId", userId); c.set("userRole", role); await next(); })
  .route("/payments", customerPaymentRoutes);
const get = async (userId: string | null, role?: string) => app(userId, role).request("/payments", {}, {});

async function booking(id: string, userId: string | null, pnr: string) {
  await pg.query(`INSERT INTO bookings (id, tenant_id, channel, status, trip_type, cabin_class, origin, destination, departure_date, flight_data, adult_count, base_fare, taxes, markup, total_amount, currency, supplier, contact_email, contact_phone, pnr, user_id)
    VALUES ($1, $2, 'B2C_WEB', 'TICKETED', 'ONEWAY', 'ECONOMY', 'RUH', 'DXB', '2027-01-10T00:00:00Z', '{}', 1, 900, 100, 50, 1050, 'INR', 'MANUAL', 'a@example.com', '0551234567', $3, $4)`,
    [id, T, pnr, userId]);
}

before(async () => {
  ({ db, pg } = createTestDb());
  await pg.query(`INSERT INTO tenants (id, name, slug) VALUES ($1, 'Pay', 'pay')`, [T]);
  await pg.query(`INSERT INTO users (id, tenant_id, email, name, role) VALUES ('u-me', $1, 'me@example.com', 'Me', 'CUSTOMER'), ('u-other', $1, 'o@example.com', 'Other', 'CUSTOMER')`, [T]);
  await booking("b-mine", "u-me", "ABC123");
  await booking("b-other", "u-other", "ZZZ999");
  await pg.query(`INSERT INTO payments (booking_id, gateway, amount, currency, status, gateway_payment_id) VALUES ('b-mine', 'NOMOD', 1050, 'INR', 'SUCCESS', 'secret-charge-1')`);
  await pg.query(`INSERT INTO payments (booking_id, gateway, amount, currency, status, gateway_payment_id) VALUES ('b-other', 'NOMOD', 777, 'INR', 'SUCCESS', 'secret-charge-2')`);
  await pg.query(`INSERT INTO booking_amendments (tenant_id, booking_id, type, status, amount_paid, currency, refund_amount, refund_method, refund_status) VALUES ($1, 'b-mine', 'CANCELLATION', 'SUCCESS', 1050, 'INR', 800, 'NOMOD', 'DONE')`, [T]);
});

test("lists only the signed-in customer's own payments and refunds", async () => {
  const r = await get("u-me");
  assert.equal(r.status, 200);
  const d = await r.json() as any;
  assert.equal(d.payments.length, 1);
  assert.equal(d.payments[0].pnr, "ABC123");
  assert.equal(d.payments[0].amount, 1050);
  assert.equal(d.payments[0].method, "Card");
  assert.equal(d.payments[0].origin, "RUH");
  assert.equal(d.refunds.length, 1);
  assert.equal(d.refunds[0].amount, 800);
  assert.equal(d.refunds[0].refundTo, "Original card");
  assert.equal(d.refunds[0].currency, "INR");
  assert.ok(!JSON.stringify(d).includes("secret-charge"), "gateway ids are never returned");
  assert.ok(!JSON.stringify(d).includes("ZZZ999"), "another customer's booking is never returned");
});

test("a customer with no bookings gets empty lists", async () => {
  await pg.query(`INSERT INTO users (id, tenant_id, email, name, role) VALUES ('u-new', $1, 'n@example.com', 'New', 'CUSTOMER')`, [T]);
  assert.deepEqual(await (await get("u-new")).json(), { payments: [], refunds: [] });
});

test("needs a signed-in customer", async () => {
  assert.equal((await get(null)).status, 403);
  assert.equal((await get("u-me", "AGENT_ADMIN")).status, 403);
});
