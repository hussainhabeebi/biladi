// Hotel stays (LiteAPI) — website helpers. API: apps/api/src/routes/stays.ts.

import { API } from "./customer-api";

export interface StayRoom { adults: number; childAges: number[] }
export interface StayQuery { city: string; cc: string; checkIn: string; checkOut: string; rooms: StayRoom[] }

/** Quick picks: holy cities first (LiteAPI spellings are handled by the API). */
export const STAY_CITIES: { label: string; city: string; cc: string }[] = [
  { label: "Makkah", city: "Makkah", cc: "SA" },
  { label: "Madinah", city: "Madinah", cc: "SA" },
  { label: "Jeddah", city: "Jeddah", cc: "SA" },
  { label: "Riyadh", city: "Riyadh", cc: "SA" },
  { label: "Dammam", city: "Dammam", cc: "SA" },
  { label: "AlUla", city: "AlUla", cc: "SA" },
  { label: "Dubai", city: "Dubai", cc: "AE" },
  { label: "Cairo", city: "Cairo", cc: "EG" },
  { label: "Istanbul", city: "Istanbul", cc: "TR" },
  { label: "Kuala Lumpur", city: "Kuala Lumpur", cc: "MY" },
  { label: "London", city: "London", cc: "GB" },
];

// rooms in the URL: "2" = 2 adults; "2-5-8" = 2 adults + children aged 5 and 8; rooms joined by "_".
export const roomsToParam = (rooms: StayRoom[]) => rooms.map((r) => [r.adults, ...r.childAges].join("-")).join("_");
export function roomsFromParam(v: string | null | undefined): StayRoom[] {
  const rooms = String(v ?? "2").split("_").map((r) => r.split("-").map(Number)).filter((n) => n[0] >= 1)
    .map(([a, ...kids]) => ({ adults: Math.min(8, a), childAges: kids.filter((k) => k >= 0 && k <= 17).slice(0, 4) }));
  return rooms.length ? rooms.slice(0, 5) : [{ adults: 2, childAges: [] }];
}
export const stayParams = (q: StayQuery) =>
  new URLSearchParams({ city: q.city, cc: q.cc, in: q.checkIn, out: q.checkOut, rooms: roomsToParam(q.rooms) }).toString();
export function queryFrom(sp: Record<string, string | string[] | undefined>): StayQuery | null {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) as string | undefined;
  const checkIn = one("in"), checkOut = one("out");
  if (!checkIn || !checkOut || !/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut)) return null;
  return { city: one("city") ?? "", cc: (one("cc") ?? "SA").toUpperCase(), checkIn, checkOut, rooms: roomsFromParam(one("rooms")) };
}

export const nightsOf = (a: string, b: string) => Math.max(1, Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000));
export const guestsOf = (rooms: StayRoom[]) => rooms.reduce((n, r) => n + r.adults + r.childAges.length, 0);
export const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
export const money = (n: number, cur: string) => {
  try { return new Intl.NumberFormat("en-SA", { style: "currency", currency: cur || "SAR", maximumFractionDigits: 0 }).format(n); }
  catch { return `${cur} ${Math.round(n)}`; }
};

export async function stayApi<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}/api/stays${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", "x-tenant-slug": "biladi" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await res.json().catch(() => ({})) as any;
  if (!res.ok) throw Object.assign(new Error(data.error ?? `Request failed (${res.status})`), { status: res.status, code: data.code });
  return data as T;
}

export interface StayConfig { enabled: boolean; mode: "NOT_CONFIGURED" | "SANDBOX" | "PRODUCTION"; bookingAllowed: boolean; currency: string }
export const fetchStayConfig = () => stayApi<StayConfig>("/config").catch(() => null);
