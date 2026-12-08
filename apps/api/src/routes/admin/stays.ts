// Admin — LiteAPI hotel stays.
//
//   GET  /api/admin/integrations/liteapi    LiteAPI settings (key masked) + mode   — full admins only
//   POST /api/admin/integrations/liteapi    save settings (blank key keeps the saved one)
//   GET  /api/admin/stays                   hotel bookings, newest first          — staff "bookings" section
//   POST /api/admin/stays/:ref/cancel       cancel at LiteAPI (refund per the hotel's policy)

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { type LiteApiExchange } from "@biladibooking/suppliers";
import type { Env, Variables } from "../../types.js";
import { adminAir, listAir, loadAir } from "../../lib/air.js";
import { refreshAir } from "../air.js";
import { flightCheckoutAllowed } from "../../lib/air.js";
import { listStays, loadStay, loadStaySettings, loggedStay, saveStay, saveStaySettings, stayClient, stayMode, bookingAllowed } from "../../lib/stays.js";

export const staysAdminRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();
export const staySettingsAdminRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();
export const airAdminRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

// GET /api/admin/liteapi-flights — LiteAPI flight bookings, newest first (staff "bookings" section).
airAdminRoutes.get("/", async (c) => c.json({ bookings: (await listAir(c.env, c.get("tenantId"), 200)).map(adminAir) }));
// POST /api/admin/liteapi-flights/:ref/refresh — ask LiteAPI for the latest status now (re-sends a CREATED booking).
airAdminRoutes.post("/:ref/refresh", async (c) => {
  const tenantId = c.get("tenantId");
  const record = await loadAir(c.env, tenantId, c.req.param("ref"));
  if (!record) return c.json({ error: "Booking not found" }, 404);
  try { await refreshAir(c, record, await loadStaySettings(c.env, tenantId)); }
  catch (err: any) { return c.json({ error: `LiteAPI: ${err?.message ?? err}`, booking: adminAir(record) }, 502); }
  return c.json({ booking: adminAir(record) });
});

const mask = (v: string) => (v ? `${v.slice(0, 5)}${"•".repeat(8)}${v.slice(-4)}` : "");

staySettingsAdminRoutes.get("/", async (c) => {
  const s = await loadStaySettings(c.env, c.get("tenantId"));
  return c.json({ ...s, apiKey: mask(s.apiKey), configured: Boolean(s.apiKey), mode: stayMode(s), bookingAllowed: bookingAllowed(s), flightCheckoutAllowed: flightCheckoutAllowed(s) });
});

staySettingsAdminRoutes.post("/", zValidator("json", z.object({
  enabled:          z.boolean(),
  apiKey:           z.string().trim().max(200).optional(),
  profitPerBooking: z.number().min(0).max(5000),
  currency:         z.string().length(3).toUpperCase(),
  nationality:      z.string().length(2).toUpperCase(),
  flightsEnabled:      z.boolean().optional(),
  flightMarkupPercent: z.number().min(0).max(30).optional(),
})), async (c) => {
  const b = c.req.valid("json");
  if (b.apiKey && !/^(sand|prod)_/i.test(b.apiKey)) return c.json({ error: "That doesn't look like a LiteAPI key (it should start with sand_ or prod_)." }, 400);
  await saveStaySettings(c.env, c.get("tenantId"), b);
  return c.json({ ok: true });
});

staysAdminRoutes.get("/", async (c) => {
  const rows = await listStays(c.env, c.get("tenantId"), 200);
  return c.json({ bookings: rows.map(({ accessKey: _k, ...r }) => r) });
});

staysAdminRoutes.post("/:ref/cancel", async (c) => {
  const tenantId = c.get("tenantId");
  const record = await loadStay(c.env, tenantId, c.req.param("ref"));
  if (!record) return c.json({ error: "Booking not found" }, 404);
  if (!record.liteapiBookingId || record.status !== "CONFIRMED") return c.json({ error: "Only confirmed bookings can be cancelled." }, 409);
  const s = await loadStaySettings(c.env, tenantId);
  const sink: LiteApiExchange[] = [];
  try {
    const raw = await loggedStay(c, "bookings (cancel)", { reference: record.reference }, sink, () => stayClient(s, sink).cancel(record.liteapiBookingId!),
      (r) => ({ status: r.data?.status, fee: r.data?.cancellation_fee, refund: r.data?.refund_amount }));
    const d: any = raw.data ?? {};
    record.status = String(d.status ?? "").toUpperCase().startsWith("CANCEL") ? "CANCELLED" : record.status;
    record.cancellation = { at: new Date().toISOString(), fee: d.cancellation_fee ?? null, refund: d.refund_amount ?? null, currency: d.currency ?? null };
    await saveStay(c.env, record);
    const { accessKey: _k, ...out } = record;
    return c.json({ booking: out });
  } catch (err: any) {
    return c.json({ error: `LiteAPI could not cancel: ${err?.message ?? err}`, code: err?.code ?? "LITEAPI_ERROR" }, 502);
  }
});
