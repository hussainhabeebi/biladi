import { test } from "node:test";
import assert from "node:assert/strict";
import { Hono } from "hono";
import { paymentRoutes, tripjackTestMode } from "../src/routes/payments.ts";

const kv = (tripjack: unknown) => ({
  get: async (key: string) => (key.endsWith(":integration:tripjack") ? tripjack : null),
}) as any;

test("TripJack test payment is on for UAT (and the UAT default), off for PRODUCTION", async () => {
  assert.equal(await tripjackTestMode({ TENANT_CACHE_KV: kv({ environment: "UAT" }) } as any, "t1"), true);
  assert.equal(await tripjackTestMode({ TENANT_CACHE_KV: kv(null) } as any, "t1"), true);
  assert.equal(await tripjackTestMode({ TENANT_CACHE_KV: kv({ environment: "PRODUCTION" }) } as any, "t1"), false);
  assert.equal(await tripjackTestMode({ TENANT_CACHE_KV: { get: async () => { throw new Error("kv down"); } } } as any, "t1"), false);
});

function app(environment: string, role = "CHECKOUT", checkoutBookingId = "b1") {
  const a = new Hono<any>();
  a.use("*", async (c, next) => { c.set("tenantId", "t1"); c.set("userRole", role); c.set("checkoutBookingId", checkoutBookingId); c.set("db", {}); await next(); });
  a.route("/api/payments", paymentRoutes);
  return (body: unknown) => a.request("/api/payments/test-pay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
    { TENANT_CACHE_KV: kv({ environment }) } as any);
}

test("test-pay is refused once TripJack is on PRODUCTION", async () => {
  const res = await app("PRODUCTION")({ bookingId: "b1" });
  assert.equal(res.status, 403);
});

test("test-pay only pays the booking of the checkout session", async () => {
  const res = await app("UAT", "CHECKOUT", "other")({ bookingId: "b1" });
  assert.equal(res.status, 403);
});
