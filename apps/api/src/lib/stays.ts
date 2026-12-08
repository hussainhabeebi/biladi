// LiteAPI hotel stays — settings, profit, booking records and logging.
//
// Settings (Admin → Integrations → LiteAPI) live in TENANT_CACHE_KV at
//   admin_settings:<tenant>:integration:liteapi
// with the LITEAPI_API_KEY Worker secret as a fallback for the key.
//
// Records (no schema change), like TripSafe:
//   stay_prebook:<tenant>:<prebookId>   prebook context, SESSIONS_KV, 30 min
//   stay_booking:<tenant>:<HB-…>        booking record, TENANT_CACHE_KV
//   stay_booking_index:<tenant>         newest-first list of references (Admin)
//
// Safety: with a production key, ACC_CREDIT_CARD charges BILADI's real card. Until the
// website takes customer payment, bookings are only allowed with a sandbox key.

import { LiteApiClient, isSandboxKey, type LiteApiExchange } from "@biladibooking/suppliers";
import type { Env } from "../types.js";
import { logSupplierCall } from "./supplier-logger.js";

export interface StaySettings {
  enabled:          boolean;
  apiKey:           string;
  profitPerBooking: number;     // added to LiteAPI's net price, per booking, in `currency`
  currency:         string;     // prices requested from LiteAPI in this currency
  nationality:      string;     // default guest nationality (ISO-2)
  // Flights (same LiteAPI key). Customers pay LiteAPI's price through LiteAPI's Stripe form.
  flightsEnabled:      boolean;
  flightMarkupPercent: number;  // sent as margin.rateSearch; LiteAPI honours it only if margin editing is on
}

export const STAY_DEFAULTS = { profitPerBooking: 30, currency: "SAR", nationality: "SA" };

const settingsKey = (tenantId: string) => `admin_settings:${tenantId}:integration:liteapi`;

export async function loadStaySettings(env: Env, tenantId: string): Promise<StaySettings> {
  const saved = await env.TENANT_CACHE_KV.get(settingsKey(tenantId), "json").catch(() => null) as Partial<StaySettings> | null;
  return {
    enabled:          saved?.enabled === true,
    apiKey:           String(saved?.apiKey || env.LITEAPI_API_KEY || ""),
    profitPerBooking: Number.isFinite(Number(saved?.profitPerBooking)) ? Number(saved!.profitPerBooking) : STAY_DEFAULTS.profitPerBooking,
    currency:         String(saved?.currency || STAY_DEFAULTS.currency).toUpperCase(),
    nationality:      String(saved?.nationality || STAY_DEFAULTS.nationality).toUpperCase(),
    flightsEnabled:      saved?.flightsEnabled === true,
    flightMarkupPercent: Number.isFinite(Number(saved?.flightMarkupPercent)) ? Number(saved!.flightMarkupPercent) : 0,
  };
}

export async function saveStaySettings(env: Env, tenantId: string, s: Partial<Omit<StaySettings, "apiKey">> & { apiKey?: string }) {
  const current = await env.TENANT_CACHE_KV.get(settingsKey(tenantId), "json").catch(() => null) as Partial<StaySettings> | null;
  const given = Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined));
  const merged = { ...current, ...given, apiKey: s.apiKey || current?.apiKey || "" };
  await env.TENANT_CACHE_KV.put(settingsKey(tenantId), JSON.stringify(merged));
}

export const stayMode = (s: StaySettings) => (!s.apiKey ? "NOT_CONFIGURED" : isSandboxKey(s.apiKey) ? "SANDBOX" : "PRODUCTION");
/** Website bookings: sandbox only, until customer payment is connected. */
export const bookingAllowed = (s: StaySettings) => s.enabled && stayMode(s) === "SANDBOX";

/** Selling price = net + profit, rounded up to the next whole unit. */
export const sellPrice = (net: number, s: StaySettings) => Math.ceil(net + Math.max(0, s.profitPerBooking));

// Raw request/response of each LiteAPI call, kept on the request for the log entry.
export function stayClient(s: StaySettings, sink: LiteApiExchange[]) {
  return new LiteApiClient({ apiKey: s.apiKey, recorder: (x) => { sink.push(x); } });
}

/** Runs one LiteAPI call and writes it to Admin → API Logs (supplier LITEAPI). */
export async function loggedStay<T>(
  c: any, endpoint: string, requestSummary: Record<string, unknown>, sink: LiteApiExchange[],
  call: () => Promise<T>, summarize: (r: T) => Record<string, unknown> = () => ({}),
): Promise<T> {
  const started = Date.now();
  const requestId = crypto.randomUUID();
  const base = { tenantId: c.get("tenantId"), supplier: "LITEAPI" as const, endpoint, requestId };
  try {
    const result = await call();
    const last = sink[sink.length - 1];
    c.executionCtx.waitUntil(logSupplierCall(c.get("db"), {
      ...base, level: "INFO", httpStatus: last?.status ?? 200, durationMs: Date.now() - started,
      requestSummary: { ...requestSummary, ...summarize(result) },
    }));
    return result;
  } catch (err: any) {
    const last = sink[sink.length - 1];
    await logSupplierCall(c.get("db"), {
      ...base, level: "ERROR", httpStatus: typeof err?.statusCode === "number" ? err.statusCode : last?.status ?? undefined,
      errorCode: String(err?.code ?? "LITEAPI_ERROR"), errorMessage: String(err?.message ?? err),
      responseSnippet: String(err?.responseSnippet ?? last?.responseText ?? last?.error ?? "").slice(0, 800),
      requestSummary: { ...requestSummary, liteapiEndpoint: err?.endpoint ?? last?.endpoint }, durationMs: Date.now() - started,
    });
    throw Object.assign(err instanceof Error ? err : new Error(String(err)), { requestId });
  }
}

// ── Prebook context ──────────────────────────────────────────────────────────

export interface PrebookContext {
  prebookId: string; hotelId: string; hotelName: string; checkin: string; checkout: string;
  rooms: { adults: number; childAges: number[] }[];
  netPrice: number; sellPrice: number; currency: string;
  roomNames: string[]; boardName: string; refundable: boolean; freeUntil: string | null;
  createdAt: string;
}
const prebookKey = (tenantId: string, id: string) => `stay_prebook:${tenantId}:${id}`;
export const savePrebook = (env: Env, tenantId: string, p: PrebookContext) =>
  env.SESSIONS_KV.put(prebookKey(tenantId, p.prebookId), JSON.stringify(p), { expirationTtl: 1800 });
export const loadPrebook = async (env: Env, tenantId: string, id: string) =>
  await env.SESSIONS_KV.get(prebookKey(tenantId, id), "json").catch(() => null) as PrebookContext | null;

// ── Booking records ──────────────────────────────────────────────────────────

export interface StayRecord {
  reference: string; accessKey: string; tenantId: string; sandbox: boolean;
  status: "CONFIRMED" | "CANCELLED" | "PENDING_CHECK" | "FAILED";
  liteapiBookingId: string | null; hotelConfirmationCode: string | null;
  hotelId: string; hotelName: string; checkin: string; checkout: string;
  rooms: { adults: number; childAges: number[] }[];
  roomNames: string[]; boardName: string; refundable: boolean; freeUntil: string | null;
  netPrice: number; sellPrice: number; currency: string;
  holder: { firstName: string; lastName: string; email: string; phone: string };
  guests: { occupancyNumber: number; firstName: string; lastName: string }[];
  cancellation?: { at: string; fee: number | null; refund: number | null; currency: string | null };
  error?: string;
  createdAt: string; updatedAt: string;
}

export const REF_RE = /^HB-[0-9]{8}-[0-9A-F]{6}$/;
export function newStayReference() {
  const t = new Date();
  const ymd = `${t.getUTCFullYear()}${String(t.getUTCMonth() + 1).padStart(2, "0")}${String(t.getUTCDate()).padStart(2, "0")}`;
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `HB-${ymd}-${rand}`;
}
export const newAccessKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

const recordKey = (tenantId: string, ref: string) => `stay_booking:${tenantId}:${ref}`;
const indexKey = (tenantId: string) => `stay_booking_index:${tenantId}`;

export async function loadStay(env: Env, tenantId: string, ref: string) {
  if (!REF_RE.test(ref)) return null;
  return await env.TENANT_CACHE_KV.get(recordKey(tenantId, ref), "json").catch(() => null) as StayRecord | null;
}
export async function saveStay(env: Env, r: StayRecord, isNew = false) {
  r.updatedAt = new Date().toISOString();
  await env.TENANT_CACHE_KV.put(recordKey(r.tenantId, r.reference), JSON.stringify(r));
  if (isNew) {
    const index = (await env.TENANT_CACHE_KV.get(indexKey(r.tenantId), "json").catch(() => null) as string[] | null) ?? [];
    await env.TENANT_CACHE_KV.put(indexKey(r.tenantId), JSON.stringify([r.reference, ...index.filter((x) => x !== r.reference)].slice(0, 1000)));
  }
}
export async function listStays(env: Env, tenantId: string, limit = 100) {
  const index = (await env.TENANT_CACHE_KV.get(indexKey(tenantId), "json").catch(() => null) as string[] | null) ?? [];
  const rows = await Promise.all(index.slice(0, limit).map((ref) => loadStay(env, tenantId, ref)));
  return rows.filter((r): r is StayRecord => Boolean(r));
}

/** What the customer may see (no access key, no net price). */
export function publicStay(r: StayRecord) {
  const { accessKey: _k, tenantId: _t, netPrice: _n, ...rest } = r;
  return rest;
}

/** Same-spelling alternatives LiteAPI may use for holy cities. */
export function cityAliases(city: string): string[] {
  const c = city.trim().toLowerCase();
  if (["makkah", "mecca", "makka", "mekkah", "مكة", "مكة المكرمة"].includes(c)) return ["Mecca", "Makkah"];
  if (["madinah", "medina", "al madinah", "madina", "المدينة", "المدينة المنورة"].includes(c)) return ["Medina", "Madinah", "Al Madinah"];
  return [city.trim()];
}
