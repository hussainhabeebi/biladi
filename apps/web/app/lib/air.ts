// Flights via LiteAPI — website helpers. API: apps/api/src/routes/air.ts.
// Search URLs use the same parameters as the homepage flight form (SearchWidget).

import { API } from "./customer-api";
export { money } from "./stays";

export interface AirLegQ { origin: string; destination: string; date: string }
export interface AirQuery {
  legs: AirLegQ[]; adults: number; children: number; infants: number;
  cabinClass: "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST"; tripType: "ONEWAY" | "ROUNDTRIP" | "MULTICITY";
}
export interface AirSegment { origin: string; originName: string; destination: string; destinationName: string; departure: string; arrival: string; carrierCode: string; carrierName: string; logo: string | null; flightNumber: string; operatedBy: string | null; durationMin: number | null; stops: number }
export interface AirLeg { origin: string; destination: string; departure: string; arrival: string; durationMin: number | null; stops: number; segments: AirSegment[] }
export interface AirPrice { total: number; base: number; taxes: number; fees: number; currency: string; perAdult: number | null }
export interface AirBaggage { cabin: string | null; checked: string | null }
export interface AirTerms { refundable: boolean | null; changeable: boolean | null; notes: { level: string; message: string }[]; changeFee: string | null; refundFee: string | null }
export interface AirOffer { offerId: string; expiration: string | null; price: AirPrice; fareFamily: string; seatsLeft: number | null; baggage: AirBaggage; terms: AirTerms }
export interface AirJourney { journeyKey: string; isCheapest: boolean; durationMin: number | null; legs: AirLeg[]; offers: AirOffer[] }
export interface AirConfig { enabled: boolean; mode: "NOT_CONFIGURED" | "SANDBOX" | "PRODUCTION"; checkoutAllowed: boolean; currency: string }

const CABINS = ["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"] as const;
const isDate = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isCode = (v?: string) => !!v && /^[A-Z]{3}$/.test(v);

export function airQueryFrom(sp: Record<string, string | string[] | undefined>): AirQuery | null {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) as string | undefined;
  const n = (k: string, d: number) => { const v = Number(one(k)); return Number.isInteger(v) && v >= 0 ? v : d; };
  const tripType = one("tripType") === "ROUNDTRIP" ? "ROUNDTRIP" : one("tripType") === "MULTICITY" ? "MULTICITY" : "ONEWAY";
  let legs: AirLegQ[] = [];
  if (tripType === "MULTICITY") {
    legs = String(one("legs") ?? "").split(",").map((l) => { const m = /^([A-Z]{3})-([A-Z]{3})-(\d{4}-\d{2}-\d{2})$/.exec(l.trim().toUpperCase()); return m ? { origin: m[1], destination: m[2], date: m[3] } : null; })
      .filter((l): l is AirLegQ => Boolean(l));
  } else {
    const o = one("origin")?.toUpperCase(), d = one("destination")?.toUpperCase(), dep = one("departureDate"), ret = one("returnDate");
    if (isCode(o) && isCode(d) && isDate(dep)) {
      legs = [{ origin: o!, destination: d!, date: dep! }];
      if (tripType === "ROUNDTRIP" && isDate(ret)) legs.push({ origin: d!, destination: o!, date: ret! });
    }
  }
  if (!legs.length || legs.length > 6) return null;
  const cabin = (one("cabinClass") ?? "ECONOMY").toUpperCase();
  return {
    legs, tripType: tripType === "ROUNDTRIP" && legs.length < 2 ? "ONEWAY" : tripType,
    adults: Math.min(9, Math.max(1, n("adults", 1))), children: Math.min(8, n("children", 0)), infants: Math.min(4, n("infants", 0)),
    cabinClass: (CABINS as readonly string[]).includes(cabin) ? cabin as AirQuery["cabinClass"] : "ECONOMY",
  };
}

export function airParams(q: AirQuery) {
  const p = new URLSearchParams({ adults: String(q.adults), children: String(q.children), infants: String(q.infants), cabinClass: q.cabinClass, tripType: q.tripType });
  if (q.tripType === "MULTICITY") p.set("legs", q.legs.map((l) => `${l.origin}-${l.destination}-${l.date}`).join(","));
  else { p.set("origin", q.legs[0].origin); p.set("destination", q.legs[0].destination); p.set("departureDate", q.legs[0].date); if (q.legs[1]) p.set("returnDate", q.legs[1].date); }
  return p.toString();
}

export const searchBody = (q: AirQuery) => ({ legs: q.legs, adults: q.adults, children: q.children, infants: q.infants, cabinClass: q.cabinClass });
export const travellers = (q: { adults: number; children: number; infants: number }) =>
  [`${q.adults} adult${q.adults > 1 ? "s" : ""}`, q.children ? `${q.children} child${q.children > 1 ? "ren" : ""}` : "", q.infants ? `${q.infants} infant${q.infants > 1 ? "s" : ""}` : ""].filter(Boolean).join(", ");
export const cabinLabel = (c: string) => ({ ECONOMY: "Economy", PREMIUM_ECONOMY: "Premium economy", BUSINESS: "Business", FIRST: "First" } as Record<string, string>)[c] ?? c;

/** "2026-07-01T16:10:00" (airport local time) → "16:10". */
export const timeOf = (iso: string) => iso.slice(11, 16);
export const dateOf = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
export const dur = (m: number | null) => (m == null ? "" : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`);
export const dayShift = (a: string, b: string) => Math.round((Date.parse(`${b.slice(0, 10)}T00:00:00Z`) - Date.parse(`${a.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
export const stopsLabel = (n: number) => (n === 0 ? "Non-stop" : `${n} stop${n > 1 ? "s" : ""}`);

export async function airApi<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}/api/air${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", "x-tenant-slug": "biladi" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await res.json().catch(() => ({})) as any;
  if (!res.ok && res.status !== 202) throw Object.assign(new Error(data.error ?? `Request failed (${res.status})`), { status: res.status, code: data.code, data });
  return data as T;
}
export const fetchAirConfig = () => airApi<AirConfig>("/config").catch(() => null);

// The chosen offer travels from results to checkout in this browser tab only.
export interface AirSelection { q: AirQuery; offer: AirOffer; journey: Omit<AirJourney, "offers"> }
const SEL = "air_selection";
export function saveSelection(s: AirSelection) { try { sessionStorage.setItem(SEL, JSON.stringify(s)); } catch { /* private mode */ } }
export function loadSelection(): AirSelection | null { try { return JSON.parse(sessionStorage.getItem(SEL) ?? "null"); } catch { return null; } }

// ── Test-mode supplier labels ────────────────────────────────────────────────
// While LiteAPI is in sandbox (testing), result cards show which supplier a flight comes
// from. Once LiteAPI uses its live key the labels disappear for customers.
const SUPPLIER_NAMES: Record<string, string> = { TRIPJACK: "TripJack", LITEAPI: "LiteAPI", AKBAR: "Akbar", MANUAL: "Group fare", DUFFEL: "Duffel", GOOGLE_SERP: "Google" };
export const supplierName = (s?: string) => (s ? SUPPLIER_NAMES[s] ?? s : "");
export const showSupplierLabels = () => fetchAirConfig().then((c) => c?.mode === "SANDBOX");
