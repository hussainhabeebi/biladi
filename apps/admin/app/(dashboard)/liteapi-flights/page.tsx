"use client";
// Admin → LiteAPI flights. GET /api/admin/liteapi-flights. Cancellations are done in the LiteAPI dashboard for now.

import { useEffect, useState } from "react";
import { API, apiHeaders } from "@/lib/api";

interface Leg { origin: string; destination: string; departure: string; arrival: string; stops: number; segments: { flightNumber: string; carrierName: string }[] }
interface AirBooking {
  reference: string; sandbox: boolean; status: string; prebookId: string; liteapiStatus?: string; bookAttempts?: number;
  liteapiBookingId: string | null; liteapiBookingRef: string | null; pnrs: { airline: string; pnr: string }[];
  legs: Leg[]; fareFamily: string; pax: { adults: number; children: number; infants: number };
  price: number; currency: string;
  contact: { firstName: string; lastName: string; email: string; phone: string };
  passengers: { type: string; firstName: string; lastName: string; birthday: string; nationality: string; documentNumberLast4: string | null }[];
  error?: string; createdAt: string;
}
const COLOR: Record<string, string> = { CONFIRMED: "#4ade80", CANCELLED: "#94a3b8", PENDING_CHECK: "#fbbf24", BOOKING: "#fbbf24", PAYMENT_PENDING: "#64748b", FAILED: "#f87171" };
const LABEL: Record<string, string> = { PAYMENT_PENDING: "NOT PAID (abandoned or paying)", BOOKING: "BOOKING…", PENDING_CHECK: "WAITING FOR AIRLINE" };

export default function LiteApiFlightsPage() {
  const [rows, setRows] = useState<AirBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showUnpaid, setShowUnpaid] = useState(false);

  const [busy, setBusy] = useState("");
  async function load() {
    try {
      const res = await fetch(`${API}/api/admin/liteapi-flights`, { headers: apiHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setRows(data.bookings ?? []);
    } catch (e: any) { setError(e.message); } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function refresh(ref: string) {
    setBusy(ref); setError("");
    try {
      const res = await fetch(`${API}/api/admin/liteapi-flights/${ref}/refresh`, { method: "POST", headers: apiHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      await load();
    } catch (e: any) { setError(e.message); } finally { setBusy(""); }
  }

  const shown = rows.filter((r) => showUnpaid || r.status !== "PAYMENT_PENDING");
  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", marginBottom: 8 }}>LiteAPI flights</h1>
      <p style={{ color: "#64748b", fontSize: 14, marginBottom: 12 }}>
        Flight bookings made on the website through LiteAPI (customer paid in LiteAPI&apos;s payment form). Settings: Admin → Integrations → LiteAPI.
        To cancel or change a flight, use the LiteAPI dashboard (Bookings) for now.
      </p>
      <label style={{ color: "#94a3b8", fontSize: 13, display: "inline-flex", gap: 6, marginBottom: 12 }}>
        <input type="checkbox" checked={showUnpaid} onChange={(e) => setShowUnpaid(e.target.checked)} /> Show unpaid checkouts
      </label>
      {error && <div style={{ background: "#450a0a", color: "#fca5a5", padding: "8px 12px", borderRadius: 6, marginBottom: 12 }}>{error}</div>}
      {loading ? <p style={{ color: "#64748b" }}>Loading…</p> : shown.length === 0 ? <p style={{ color: "#64748b" }}>No flight bookings yet.</p> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {shown.map((r) => (
            <div key={r.reference} style={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 12, padding: 16 }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <strong style={{ color: "#f1f5f9" }}>{r.reference}</strong>
                <span style={{ fontSize: 12, fontWeight: 700, color: COLOR[r.status] ?? "#e2e8f0" }}>{LABEL[r.status] ?? r.status}</span>
                {r.sandbox && <span style={{ fontSize: 11, fontWeight: 700, color: "#fbbf24", border: "1px solid #fbbf24", borderRadius: 999, padding: "1px 8px" }}>SANDBOX</span>}
                <span style={{ marginLeft: "auto", color: "#94a3b8", fontSize: 12 }}>{new Date(r.createdAt).toLocaleString("en-GB")}</span>
              </div>
              {r.legs.map((l, i) => (
                <div key={i} style={{ color: "#e2e8f0", fontSize: 14, marginTop: 6 }}>
                  <b>{l.origin} → {l.destination}</b> · {l.departure.replace("T", " ").slice(0, 16)} · {l.segments.map((s) => s.flightNumber).join(", ")} · {l.stops ? `${l.stops} stop${l.stops > 1 ? "s" : ""}` : "non-stop"}
                </div>
              ))}
              <div style={{ color: "#94a3b8", fontSize: 13, marginTop: 4 }}>
                {r.passengers.map((p) => `${p.firstName} ${p.lastName} (${p.type.toLowerCase()})`).join(", ")} · Contact: {r.contact.email} · {r.contact.phone}
              </div>
              <div style={{ color: "#94a3b8", fontSize: 13, marginTop: 4 }}>
                Paid <b style={{ color: "#f1f5f9" }}>{r.currency} {r.price}</b> · {r.fareFamily || "fare"}
              </div>
              <div style={{ color: "#64748b", fontSize: 12, marginTop: 4 }}>
                LiteAPI ref: {r.liteapiBookingRef ?? "—"} · Airline PNR: {r.pnrs.length ? r.pnrs.map((p) => `${p.airline} ${p.pnr}`).join(", ") : "pending"}
                {r.liteapiStatus && <> · LiteAPI status: {r.liteapiStatus}</>}
                {r.bookAttempts ? <> · booking attempts: {r.bookAttempts}</> : null}
                {r.error && <> · Error: {r.error}</>}
              </div>
              {["BOOKING", "PENDING_CHECK", "CONFIRMED"].includes(r.status) && (
                <button onClick={() => void refresh(r.reference)} disabled={busy === r.reference}
                  style={{ marginTop: 10, background: "transparent", color: "#D5AD57", border: "1px solid #D5AD57", borderRadius: 8, padding: "6px 14px", cursor: "pointer", fontSize: 13 }}>
                  {busy === r.reference ? "Checking…" : "Check status with LiteAPI"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
