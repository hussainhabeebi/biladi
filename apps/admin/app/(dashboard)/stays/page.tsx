"use client";
// Admin → Hotel bookings (LiteAPI). GET /api/admin/stays, POST /api/admin/stays/:ref/cancel.

import { useEffect, useState } from "react";
import { API, apiHeaders } from "@/lib/api";

interface Stay {
  reference: string; sandbox: boolean; status: string; liteapiBookingId: string | null; hotelConfirmationCode: string | null;
  hotelName: string; checkin: string; checkout: string; rooms: { adults: number; childAges: number[] }[];
  roomNames: string[]; boardName: string; refundable: boolean; freeUntil: string | null;
  netPrice: number; sellPrice: number; currency: string;
  holder: { firstName: string; lastName: string; email: string; phone: string };
  cancellation?: { at: string; fee: number | null; refund: number | null; currency: string | null };
  error?: string; createdAt: string;
}
const COLOR: Record<string, string> = { CONFIRMED: "#4ade80", CANCELLED: "#94a3b8", PENDING_CHECK: "#fbbf24", FAILED: "#f87171" };

export default function StaysPage() {
  const [rows, setRows] = useState<Stay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const res = await fetch(`${API}/api/admin/stays`, { headers: apiHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setRows(data.bookings ?? []);
    } catch (e: any) { setError(e.message); } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function cancel(r: Stay) {
    if (!confirm(`Cancel ${r.reference} at ${r.hotelName}? ${r.refundable ? "Refund follows the hotel's cancellation policy." : "This rate is NON-REFUNDABLE."}`)) return;
    setBusy(r.reference); setError("");
    try {
      const res = await fetch(`${API}/api/admin/stays/${r.reference}/cancel`, { method: "POST", headers: apiHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      await load();
    } catch (e: any) { setError(e.message); } finally { setBusy(""); }
  }

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", marginBottom: 8 }}>Hotel bookings</h1>
      <p style={{ color: "#64748b", fontSize: 14, marginBottom: 16 }}>Hotel and Umrah hotel bookings made on the website through LiteAPI. Settings: Admin → Integrations → LiteAPI.</p>
      {error && <div style={{ background: "#450a0a", color: "#fca5a5", padding: "8px 12px", borderRadius: 6, marginBottom: 12 }}>{error}</div>}
      {loading ? <p style={{ color: "#64748b" }}>Loading…</p> : rows.length === 0 ? <p style={{ color: "#64748b" }}>No hotel bookings yet.</p> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {rows.map((r) => (
            <div key={r.reference} style={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 12, padding: 16 }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <strong style={{ color: "#f1f5f9" }}>{r.reference}</strong>
                <span style={{ fontSize: 12, fontWeight: 700, color: COLOR[r.status] ?? "#e2e8f0" }}>{r.status.replace("_", " ")}</span>
                {r.sandbox && <span style={{ fontSize: 11, fontWeight: 700, color: "#fbbf24", border: "1px solid #fbbf24", borderRadius: 999, padding: "1px 8px" }}>SANDBOX</span>}
                <span style={{ marginLeft: "auto", color: "#94a3b8", fontSize: 12 }}>{new Date(r.createdAt).toLocaleString("en-GB")}</span>
              </div>
              <div style={{ color: "#e2e8f0", fontSize: 14, marginTop: 8 }}>
                <b>{r.hotelName || "Hotel"}</b> · {r.checkin} → {r.checkout} · {r.rooms.length} room{r.rooms.length > 1 ? "s" : ""} · {r.roomNames.join(" + ")} · {r.boardName}
              </div>
              <div style={{ color: "#94a3b8", fontSize: 13, marginTop: 4 }}>
                Guest: {r.holder.firstName} {r.holder.lastName} · {r.holder.email} · {r.holder.phone}
              </div>
              <div style={{ color: "#94a3b8", fontSize: 13, marginTop: 4 }}>
                Selling price <b style={{ color: "#f1f5f9" }}>{r.currency} {r.sellPrice}</b> · net {r.currency} {r.netPrice} · profit {r.currency} {Math.round((r.sellPrice - r.netPrice) * 100) / 100}
                {" "}· {r.refundable ? `refundable${r.freeUntil ? ` (free until ${r.freeUntil})` : ""}` : "non-refundable"}
              </div>
              <div style={{ color: "#64748b", fontSize: 12, marginTop: 4 }}>
                LiteAPI booking: {r.liteapiBookingId ?? "—"} · Hotel confirmation: {r.hotelConfirmationCode ?? "pending"}
                {r.cancellation && <> · Cancelled {new Date(r.cancellation.at).toLocaleString("en-GB")} · fee {r.cancellation.fee ?? "—"} · refund {r.cancellation.refund ?? "—"} {r.cancellation.currency ?? ""}</>}
                {r.error && <> · Error: {r.error}</>}
              </div>
              {r.status === "CONFIRMED" && (
                <button onClick={() => void cancel(r)} disabled={busy === r.reference}
                  style={{ marginTop: 10, background: "transparent", color: "#fca5a5", border: "1px solid #7f1d1d", borderRadius: 8, padding: "6px 14px", cursor: "pointer", fontSize: 13 }}>
                  {busy === r.reference ? "Cancelling…" : "Cancel booking"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
