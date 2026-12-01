// Public service enquiries from the website (no sign-in needed).
//
//   POST /api/enquiries   { service, name, phone, email?, preferredContact?, details?, message?, website? }
//
// For services the website cannot book online yet (Umrah hotels, transfers, car rental,
// holiday packages, visa assistance, insurance…) the customer leaves their requirements
// and our team prepares a quote. Each enquiry is saved as a support request with type
// ENQUIRY_<SERVICE>, so it appears in Admin → Support next to the other customer requests.
//
// Abuse protection: a hidden "website" field (bots fill it in; we pretend it worked) and
// at most 8 enquiries per hour from one network.

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { supportRequests } from "@biladibooking/db/schema";
import type { Env, Variables } from "../types.js";

export const ENQUIRY_SERVICES = [
  "FLIGHT", "HOTEL", "UMRAH_HOTEL", "TRANSFER", "CAR_RENTAL", "HOLIDAY", "VISA", "INSURANCE",
] as const;
export type EnquiryService = (typeof ENQUIRY_SERVICES)[number];

const SERVICE_LABEL: Record<EnquiryService, string> = {
  FLIGHT: "Flights", HOTEL: "Hotels", UMRAH_HOTEL: "Umrah hotels (Makkah / Madinah)", TRANSFER: "Airport & intercity transfer",
  CAR_RENTAL: "Car rental", HOLIDAY: "Holiday package", VISA: "Visa assistance", INSURANCE: "Travel insurance",
};

const HOURLY_LIMIT = 8;

const text = (max: number) => z.string().trim().max(max);

export const enquirySchema = z.object({
  service:          z.enum(ENQUIRY_SERVICES),
  name:             text(80).pipe(z.string().min(2, "Please enter your name")),
  phone:            text(24).refine((v) => { const d = v.replace(/\D/g, ""); return d.length >= 8 && d.length <= 15; }, "Please enter a valid mobile number"),
  email:            text(120).pipe(z.string().email("Please enter a valid email").or(z.literal(""))).optional(),
  preferredContact: z.enum(["WHATSAPP", "CALL", "EMAIL"]).optional(),
  // Service-specific answers, e.g. { "Check-in": "2026-12-20", "Guests": "4" }.
  details:          z.record(text(60), text(200)).refine((d) => Object.keys(d).length <= 15, "Too many details").optional(),
  message:          text(1500).optional(),
  website:          z.string().max(200).optional(),   // honeypot: must stay empty
});
export type EnquiryInput = z.infer<typeof enquirySchema>;

/** The text staff read in Admin → Support. */
export function enquiryMessage(e: EnquiryInput): string {
  const lines = [
    `New enquiry: ${SERVICE_LABEL[e.service]}`,
    `Name: ${e.name}`,
    `Mobile: ${e.phone}`,
    ...(e.email ? [`Email: ${e.email}`] : []),
    ...(e.preferredContact ? [`Preferred contact: ${e.preferredContact === "WHATSAPP" ? "WhatsApp" : e.preferredContact === "CALL" ? "Phone call" : "Email"}`] : []),
    ...Object.entries(e.details ?? {}).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
    ...(e.message ? ["", e.message] : []),
  ];
  return lines.join("\n");
}

const clientIp = (c: { req: { header(n: string): string | undefined } }) =>
  c.req.header("cf-connecting-ip") ?? c.req.header("x-forwarded-for") ?? "x";

export const enquiryRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

enquiryRoutes.post("/", zValidator("json", enquirySchema, (result, c) => {
  if (!result.success) return c.json({ error: result.error.issues[0]?.message ?? "Please check the form" }, 400);
}), async (c) => {
  const body = c.req.valid("json");
  // Bots fill the hidden field: answer as if it worked, save nothing.
  if (body.website) return c.json({ ok: true, reference: "BB-RECEIVED" }, 201);

  const key = `enquiry_rl:${c.get("tenantId")}:${clientIp(c)}:${new Date().toISOString().slice(0, 13)}`;
  const used = Number(await c.env.SESSIONS_KV.get(key).catch(() => null) ?? 0);
  if (used >= HOURLY_LIMIT) return c.json({ error: "Too many enquiries from this network. Please message us on WhatsApp instead." }, 429);
  c.executionCtx.waitUntil(c.env.SESSIONS_KV.put(key, String(used + 1), { expirationTtl: 3700 }).catch(() => {}));

  const [row] = await c.get("db").insert(supportRequests).values({
    tenantId:     c.get("tenantId"),
    type:         `ENQUIRY_${body.service}`,
    message:      enquiryMessage(body),
    contactEmail: body.email || null,
    contactPhone: body.phone,
  }).returning({ id: supportRequests.id });

  return c.json({ ok: true, reference: `BB-${row.id.replace(/-/g, "").slice(0, 8).toUpperCase()}` }, 201);
});
