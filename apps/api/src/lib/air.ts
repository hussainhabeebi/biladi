// LiteAPI flights — checkout context and booking records.
//
// Same LiteAPI key and settings as hotels (lib/stays.ts: flightsEnabled, flightMarkupPercent).
// Customers pay LiteAPI's price with LiteAPI's payment form (Stripe); BILADI's profit is the
// markup set in the LiteAPI dashboard (or flightMarkupPercent where LiteAPI allows it).
//
// Records (no schema change), like hotels:
//   air_check:<tenant>:<checkId>        verified offer, SESSIONS_KV, 30 min
//   air_booking:<tenant>:<AF-…>         booking record, TENANT_CACHE_KV
//   air_booking_index:<tenant>          newest-first list of references (Admin)
//
// Safety: a production key would take real card payments into LiteAPI's account, not BILADI's
// own Saudi gateway. Until that is agreed, flight checkout is allowed with a sandbox key only.

import type { AirLeg, AirBaggage, AirTerms, AirRequirements } from "@biladibooking/suppliers";
import type { Env } from "../types.js";
import { stayMode, type StaySettings } from "./stays.js";

export const flightsOn = (s: StaySettings) => s.flightsEnabled && Boolean(s.apiKey);
export const flightCheckoutAllowed = (s: StaySettings) => flightsOn(s) && stayMode(s) === "SANDBOX";

export interface SearchLeg { origin: string; destination: string; date: string }
export interface PaxCount { adults: number; children: number; infants: number }

// ── Verified offer (between the price check and the passenger form) ──────────

export interface AirCheck {
  checkId: string; offerId: string; searchLegs: SearchLeg[]; pax: PaxCount;
  price: number; currency: string; fareFamily: string; legs: AirLeg[]; baggage: AirBaggage; terms: AirTerms;
  requirements: AirRequirements; expiration: string | null; createdAt: string;
}
const checkKey = (tenantId: string, id: string) => `air_check:${tenantId}:${id}`;
export const saveCheck = (env: Env, tenantId: string, c: AirCheck) =>
  env.SESSIONS_KV.put(checkKey(tenantId, c.checkId), JSON.stringify(c), { expirationTtl: 1800 });
export const loadCheck = async (env: Env, tenantId: string, id: string) =>
  /^[0-9a-f]{32}$/.test(id) ? await env.SESSIONS_KV.get(checkKey(tenantId, id), "json").catch(() => null) as AirCheck | null : null;

// ── Booking records ──────────────────────────────────────────────────────────

export type AirStatus = "PAYMENT_PENDING" | "BOOKING" | "CONFIRMED" | "PENDING_CHECK" | "CANCELLED" | "FAILED";

export interface AirPassengerRecord {
  type: "ADULT" | "CHILD" | "INFANT"; firstName: string; lastName: string; birthday: string; gender: "M" | "F";
  nationality: string; documentNumberLast4: string | null; documentExpiry: string | null;
}

export interface AirRecord {
  reference: string; accessKey: string; tenantId: string; sandbox: boolean; status: AirStatus;
  prebookId: string; transactionId: string | null;
  liteapiBookingId: string | null; liteapiBookingRef: string | null; pnrs: { airline: string; pnr: string }[];
  liteapiStatus?: string;          // LiteAPI's own status: CREATED, PENDING_CONFIRMATION, CONFIRMED, CANCELLED…
  bookAttempts?: number;           // POST /flights/bookings calls (a CREATED booking is re-sent, same prebook)
  lastBookAttemptAt?: string;
  legs: AirLeg[]; fareFamily: string; baggage: AirBaggage; terms: AirTerms; pax: PaxCount;
  price: number; currency: string;
  contact: { firstName: string; lastName: string; email: string; phone: string };
  passengers: AirPassengerRecord[];
  error?: string;
  createdAt: string; updatedAt: string;
}

export const AIR_REF_RE = /^AF-[0-9]{8}-[0-9A-F]{6}$/;
export function newAirReference() {
  const t = new Date();
  const ymd = `${t.getUTCFullYear()}${String(t.getUTCMonth() + 1).padStart(2, "0")}${String(t.getUTCDate()).padStart(2, "0")}`;
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `AF-${ymd}-${rand}`;
}
export const newHexId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

const recordKey = (tenantId: string, ref: string) => `air_booking:${tenantId}:${ref}`;
const indexKey = (tenantId: string) => `air_booking_index:${tenantId}`;

export async function loadAir(env: Env, tenantId: string, ref: string) {
  if (!AIR_REF_RE.test(ref)) return null;
  return await env.TENANT_CACHE_KV.get(recordKey(tenantId, ref), "json").catch(() => null) as AirRecord | null;
}
export async function saveAir(env: Env, r: AirRecord, isNew = false) {
  r.updatedAt = new Date().toISOString();
  await env.TENANT_CACHE_KV.put(recordKey(r.tenantId, r.reference), JSON.stringify(r));
  if (isNew) {
    const index = (await env.TENANT_CACHE_KV.get(indexKey(r.tenantId), "json").catch(() => null) as string[] | null) ?? [];
    await env.TENANT_CACHE_KV.put(indexKey(r.tenantId), JSON.stringify([r.reference, ...index.filter((x) => x !== r.reference)].slice(0, 1000)));
  }
}
export async function listAir(env: Env, tenantId: string, limit = 100) {
  const index = (await env.TENANT_CACHE_KV.get(indexKey(tenantId), "json").catch(() => null) as string[] | null) ?? [];
  const rows = await Promise.all(index.slice(0, limit).map((ref) => loadAir(env, tenantId, ref)));
  return rows.filter((r): r is AirRecord => Boolean(r));
}

/** What the customer may see (no access key, payment ids or tenant). */
export function publicAir(r: AirRecord) {
  const { accessKey: _k, tenantId: _t, transactionId: _x, prebookId: _p, ...rest } = r;
  return rest;
}
/** Admin view (no access key or payment ids). */
export function adminAir(r: AirRecord) {
  const { accessKey: _k, transactionId: _x, ...rest } = r;
  return rest;
}
