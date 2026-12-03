import test, { before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { Hono } from "hono";
import { jwtVerify } from "jose";
import { createTestDb, type TestSql } from "./fixtures/d1-sqlite.js";
import { authRoutes } from "../src/routes/auth.js";
import { normalizePhone, phoneVariants, OTP_MAX_TRIES } from "../src/lib/customer-otp.js";
import { testOutbox } from "../src/lib/sms.js";

const T = "otp-tenant";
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
const app = () => new Hono<any>()
  .use("*", async (c, next) => { c.set("db", db); c.set("tenantId", T); await next(); })
  .route("/a", authRoutes);
const post = (path: string, body: unknown, ip = "1.1.1.1") =>
  app().request(`/a${path}`, { method: "POST", headers: { "Content-Type": "application/json", "cf-connecting-ip": ip }, body: JSON.stringify(body) }, env);
const lastCode = () => /^(\d{6}) is your BILADI BOOKING login code/.exec(testOutbox.at(-1)!.text)![1];

before(async () => {
  ({ db, pg } = createTestDb());
  await pg.query(`INSERT INTO tenants (id, name, slug) VALUES ($1, 'OTP', 'otp')`, [T]);
  await pg.query(`INSERT INTO users (id, tenant_id, email, name, phone, role) VALUES ('u-old', $1, 'old@example.com', 'Old Customer', '9847012345', 'CUSTOMER')`, [T]);
  await pg.query(`INSERT INTO users (id, tenant_id, email, name, phone, role) VALUES ('u-agent', $1, 'agent@example.com', 'Agent', '+919800000001', 'AGENT_ADMIN')`, [T]);
});
beforeEach(() => { env = { SESSIONS_KV: memoryKv(), JWT_SECRET: "test-secret", ENVIRONMENT: "test", SMS_PROVIDER: "test" }; });

test("phone numbers: Indian 10-digit, 0 / 91 prefixes and international numbers", () => {
  assert.equal(normalizePhone("98466 06766"), "+919846606766");
  assert.equal(normalizePhone("09846606766"), "+919846606766");
  assert.equal(normalizePhone("919846606766"), "+919846606766");
  assert.equal(normalizePhone("+971 50 123 4567"), "+971501234567");
  assert.equal(normalizePhone("00966-55-123-4567"), "+966551234567");
  assert.equal(normalizePhone("12345"), null);
  assert.equal(normalizePhone("5012345678"), null);       // not an Indian mobile, no country code
  assert.ok(phoneVariants("+919846606766").includes("9846606766"));
});

test("new customer: code by SMS, name required, account created, 30-day session", async () => {
  const r = await post("/customer/otp/request", { phone: "98466 06766" });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, resendAfter: 30, expiresIn: 600 });
  assert.equal(testOutbox.at(-1)!.to, "+919846606766");
  const code = lastCode();
  // No name: refused BEFORE the code is used, so the same code still works.
  const noName = await post("/customer/otp/verify", { phone: "9846606766", code });
  assert.equal(noName.status, 400);
  assert.equal((await noName.json() as any).needName, true);
  const v = await post("/customer/otp/verify", { phone: "9846606766", code, name: "  Fathima   K " });
  assert.equal(v.status, 201);
  const d = await v.json() as any;
  assert.equal(d.created, true);
  assert.equal(d.expiresIn, 30 * 86400);
  assert.deepEqual(d.customer, { name: "Fathima K", phone: "+919846606766", email: null });
  const { payload } = await jwtVerify(d.token, new TextEncoder().encode("test-secret"));
  assert.equal(payload.scope, "customer-profile");
  assert.ok(Number(payload.exp) - Number(payload.iat) === 30 * 86400);
  const [u] = (await pg.query(`SELECT name, phone, role, phone_verified FROM users WHERE phone = '+919846606766'`)).rows;
  assert.deepEqual({ ...u, phone_verified: Boolean(u.phone_verified) }, { name: "Fathima K", phone: "+919846606766", role: "CUSTOMER", phone_verified: true });
  // The code works once only.
  assert.equal((await post("/customer/otp/verify", { phone: "9846606766", code, name: "Fathima K" })).status, 401);
});

test("returning customer saved as a plain 10-digit number: signs in, number normalised", async () => {
  await post("/customer/otp/request", { phone: "+91 98470 12345" });
  const v = await post("/customer/otp/verify", { phone: "9847012345", code: lastCode() });
  assert.equal(v.status, 200);
  const d = await v.json() as any;
  assert.equal(d.created, false);
  assert.equal(d.customer.name, "Old Customer");
  assert.equal(d.customer.email, "old@example.com");
  assert.equal((await pg.query(`SELECT phone FROM users WHERE id = 'u-old'`)).rows[0].phone, "+919847012345");
});

test("business (agent / staff) numbers are refused", async () => {
  await post("/customer/otp/request", { phone: "9800000001" });
  const v = await post("/customer/otp/verify", { phone: "9800000001", code: lastCode(), name: "X Y" });
  assert.equal(v.status, 409);
});

test("wrong codes: tries counted, then the code is cancelled", async () => {
  await post("/customer/otp/request", { phone: "9846600001" });
  const good = lastCode();
  const wrong = good === "000000" ? "111111" : "000000";
  for (let i = 1; i < OTP_MAX_TRIES; i++) {
    const r = await post("/customer/otp/verify", { phone: "9846600001", code: wrong, name: "Test User" });
    assert.equal(r.status, 401);
    assert.match((await r.json() as any).error, new RegExp(`${OTP_MAX_TRIES - i} tries left`));
  }
  assert.match((await (await post("/customer/otp/verify", { phone: "9846600001", code: wrong, name: "Test User" })).json() as any).error, /Too many wrong codes/);
  assert.equal((await post("/customer/otp/verify", { phone: "9846600001", code: good, name: "Test User" })).status, 401);
});

test("limits: 30 s between codes, 5 per number per hour", async () => {
  const t0 = Date.now();
  assert.equal((await post("/customer/otp/request", { phone: "9846600002" })).status, 200);
  const again = await post("/customer/otp/request", { phone: "9846600002" });
  assert.equal(again.status, 429);
  assert.ok((await again.json() as any).retryAfter <= 30);
  // Pretend the earlier codes were sent long ago, then hit the hourly cap.
  const kv = env.SESSIONS_KV;
  for (let i = 0; i < 4; i++) {
    const k = [...kv.store.keys()].find((x: string) => x.startsWith(`cotp:${T}:`))!;
    kv.store.set(k, JSON.stringify({ ...JSON.parse(kv.store.get(k)), sentAt: t0 - 60_000 }));
    assert.equal((await post("/customer/otp/request", { phone: "9846600002" })).status, 200);
  }
  const k = [...kv.store.keys()].find((x: string) => x.startsWith(`cotp:${T}:`))!;
  kv.store.set(k, JSON.stringify({ ...JSON.parse(kv.store.get(k)), sentAt: t0 - 60_000 }));
  const capped = await post("/customer/otp/request", { phone: "9846600002" });
  assert.equal(capped.status, 429);
  assert.match((await capped.json() as any).error, /in an hour/);
});

test("no SMS provider (production, or not configured): sign-in by code is unavailable, nothing stored", async () => {
  env = { ...env, ENVIRONMENT: "production", SMS_PROVIDER: "test" };   // the test provider never runs in production
  const r = await post("/customer/otp/request", { phone: "9846600003" });
  assert.equal(r.status, 503);
  assert.equal(env.SESSIONS_KV.store.size, 0);
  env = { ...env, ENVIRONMENT: "test", SMS_PROVIDER: undefined };
  assert.equal((await post("/customer/otp/request", { phone: "9846600003" })).status, 503);
});

test("codes are stored only as a hash", async () => {
  await post("/customer/otp/request", { phone: "9846600004" });
  const code = lastCode();
  const stored = [...env.SESSIONS_KV.store.values()].join(" ");
  assert.ok(!stored.includes(code));
});

test("normalizePhone accepts Saudi local formats", () => {
  assert.equal(normalizePhone("057 934 0556"), "+966579340556");
  assert.equal(normalizePhone("579340556"), "+966579340556");
  assert.equal(normalizePhone("966579340556"), "+966579340556");
  assert.equal(normalizePhone("+966 57 934 0556"), "+966579340556");
});

// ── Email codes (Resend) ─────────────────────────────────────────────────────────────────────────
async function withResend(fn: (mails: any[]) => Promise<void>) {
  const real = globalThis.fetch;
  const mails: any[] = [];
  globalThis.fetch = (async (url: string, init: any) => {
    if (String(url).includes("api.resend.com")) { mails.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "m" }), { status: 200 }); }
    return real(url, init);
  }) as any;
  env.RESEND_API_KEY = "re_test";
  env.TENANT_CACHE_KV = memoryKv();
  try { await fn(mails); } finally { globalThis.fetch = real; }
}
const mailCode = (m: any) => /(\d{6}) is your BILADI BOOKING login code/.exec(m.subject)![1];

test("email code: new customer gets a code by Resend, needs a name, then is signed in", async () => {
  await withResend(async (mails) => {
    let r = await post("/customer/email-otp/request", { email: "New.Person@Example.com" });
    assert.equal(r.status, 200);
    assert.equal((await r.json() as any).needName, true);
    assert.equal(mails.length, 1);
    assert.deepEqual(mails[0].to, ["new.person@example.com"]);
    const code = mailCode(mails[0]);
    assert.ok(mails[0].html.includes(code));
    assert.ok(![...env.SESSIONS_KV.store.values()].some((v: string) => v.includes(code)), "code is stored hashed only");

    r = await post("/customer/email-otp/verify", { email: "new.person@example.com", code });
    assert.equal(r.status, 400);
    r = await post("/customer/email-otp/verify", { email: "new.person@example.com", code, name: "New Person" });
    assert.equal(r.status, 201);
    const body = await r.json() as any;
    assert.ok(body.token);
    assert.equal(body.customer.email, "new.person@example.com");
    r = await post("/customer/email-otp/verify", { email: "new.person@example.com", code, name: "New Person" });
    assert.equal(r.status, 401, "a code works once");
  });
});

test("email code: existing customer signs in; wrong codes are counted; resend is throttled", async () => {
  await withResend(async (mails) => {
    let r = await post("/customer/email-otp/request", { email: "old@example.com" });
    assert.equal(r.status, 200);
    r = await post("/customer/email-otp/request", { email: "old@example.com" });
    assert.equal(r.status, 429);
    const code = mailCode(mails[0]);
    const wrong = code === "000000" ? "111111" : "000000";
    r = await post("/customer/email-otp/verify", { email: "old@example.com", code: wrong });
    assert.equal(r.status, 401);
    assert.match((await r.json() as any).error, new RegExp(`${OTP_MAX_TRIES - 1} tries left`));
    r = await post("/customer/email-otp/verify", { email: "old@example.com", code });
    assert.equal(r.status, 200);
    assert.equal((await r.json() as any).created, false);
  });
});

test("email code: business accounts can't use the customer route; staff sign in with /login { email, otp }", async () => {
  await withResend(async (mails) => {
    let r = await post("/customer/email-otp/request", { email: "agent@example.com" });
    assert.equal(r.status, 409);
    assert.equal(mails.length, 0);

    r = await post("/email-otp/request", { email: "nobody@example.com" });
    assert.equal(r.status, 200, "same answer for unknown emails");
    assert.equal(mails.length, 0);

    r = await post("/email-otp/request", { email: "Agent@Example.com" });
    assert.equal(r.status, 200);
    assert.equal(mails.length, 1);
    r = await post("/login", { email: "agent@example.com", otp: "12345x" });
    assert.equal(r.status, 401);
    r = await post("/login", { email: "agent@example.com", otp: mailCode(mails[0]) });
    assert.equal(r.status, 200);
    const body = await r.json() as any;
    assert.equal(body.role, "AGENT_ADMIN");
    assert.ok(body.token);
  });
});

test("email code: without RESEND_API_KEY the request fails clearly and stores no code", async () => {
  env.TENANT_CACHE_KV = memoryKv();
  const r = await post("/customer/email-otp/request", { email: "old@example.com" }, "2.2.2.2");
  assert.equal(r.status, 503);
  assert.equal(env.SESSIONS_KV.store.size, 0);
});

test("email code: the platform admin email gets a SUPER_ADMIN account on first code sign-in", async () => {
  await withResend(async (mails) => {
    env.PLATFORM_ADMIN_EMAIL = "Owner@Biladi.test";
    let r = await post("/email-otp/request", { email: "owner@biladi.test" });
    assert.equal(r.status, 200);
    assert.equal(mails.length, 1);
    r = await post("/login", { email: "owner@biladi.test", otp: mailCode(mails[0]) });
    assert.equal(r.status, 200);
    assert.equal((await r.json() as any).role, "SUPER_ADMIN");
  });
});
