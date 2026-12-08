"use client";
// Admin → Integrations → LiteAPI (hotels and flights). GET/POST /api/admin/integrations/liteapi.

import { useEffect, useState } from "react";
import { API, apiHeaders } from "@/lib/api";

type Mode = "NOT_CONFIGURED" | "SANDBOX" | "PRODUCTION";
interface Settings { enabled: boolean; apiKey: string; configured: boolean; mode: Mode; bookingAllowed: boolean; profitPerBooking: number; currency: string; nationality: string;
  flightsEnabled: boolean; flightMarkupPercent: number; flightCheckoutAllowed: boolean }

const MODE_LABEL: Record<Mode, { text: string; color: string }> = {
  NOT_CONFIGURED: { text: "No key saved", color: "#94a3b8" },
  SANDBOX:        { text: "Sandbox (test) — test card, no real bookings", color: "#fbbf24" },
  PRODUCTION:     { text: "Production (live) — real bookings on the company card", color: "#4ade80" },
};

export function LiteApiIntegration() {
  const [s, setS] = useState<Settings | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [state, setState] = useState<{ saving: boolean; saved: boolean; error: string }>({ saving: false, saved: false, error: "" });

  async function load() {
    try {
      const res = await fetch(`${API}/api/admin/integrations/liteapi`, { headers: apiHeaders() });
      if (!res.ok) throw new Error(`Unable to load LiteAPI settings (${res.status})`);
      setS(await res.json());
    } catch (e: any) { setState((x) => ({ ...x, error: e.message })); }
  }
  useEffect(() => { void load(); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!s) return;
    setState({ saving: true, saved: false, error: "" });
    try {
      const res = await fetch(`${API}/api/admin/integrations/liteapi`, {
        method: "POST", headers: apiHeaders(),
        body: JSON.stringify({ enabled: s.enabled, profitPerBooking: Number(s.profitPerBooking), currency: s.currency, nationality: s.nationality, flightsEnabled: s.flightsEnabled, flightMarkupPercent: Number(s.flightMarkupPercent) || 0, ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as any).error ?? `HTTP ${res.status}`);
      setApiKey("");
      await load();
      setState({ saving: false, saved: true, error: "" });
    } catch (e: any) { setState({ saving: false, saved: false, error: e.message }); }
  }

  const mode = MODE_LABEL[s?.mode ?? "NOT_CONFIGURED"];
  return (
    <section style={{ ...card, marginTop: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#D5AD57" }} />
        <h2 style={{ fontSize: 16, fontWeight: 700, color: "#f1f5f9", margin: 0 }}>LiteAPI — Hotels, Umrah hotels &amp; Flights</h2>
        <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 20, background: "#D5AD5722", color: "#D5AD57" }}>Nuitée Connect</span>
      </div>
      <p style={{ color: "#94a3b8", fontSize: 13, marginBottom: 16, lineHeight: 1.6 }}>
        Live hotel search, price check (prebook) and booking. Prices are LiteAPI&apos;s net rate plus the profit below.
        Get the key from the LiteAPI dashboard → Home → &quot;Copy your API key&quot;. <b>Sandbox keys start with <code style={code}>sand_</code></b>; production keys with <code style={code}>prod_</code>.
      </p>
      {!s ? <p style={{ color: "#64748b" }}>{state.error || "Loading…"}</p> : (
        <form onSubmit={save}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
            <div>
              <div style={label}>LiteAPI API key</div>
              <input type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} style={input}
                placeholder={s.configured ? `Saved (${s.apiKey}) — leave blank to keep` : "sand_… or prod_…"} />
              <p style={{ ...hint, color: mode.color }}>Mode: {mode.text}</p>
            </div>
            <div>
              <div style={label}>Profit per hotel booking ({s.currency})</div>
              <input type="number" min={0} max={5000} step={1} value={s.profitPerBooking} onChange={(e) => setS({ ...s, profitPerBooking: Number(e.target.value) })} style={input} />
              <p style={hint}>Added to LiteAPI&apos;s net price on every booking. Gateway fees and VAT are not deducted yet.</p>
            </div>
            <div>
              <div style={label}>Price currency</div>
              <input value={s.currency} maxLength={3} onChange={(e) => setS({ ...s, currency: e.target.value.toUpperCase() })} style={input} />
            </div>
            <div>
              <div style={label}>Default guest nationality (ISO-2)</div>
              <input value={s.nationality} maxLength={2} onChange={(e) => setS({ ...s, nationality: e.target.value.toUpperCase() })} style={input} />
            </div>
          </div>
          <div onClick={() => setS({ ...s, enabled: !s.enabled })} style={{ background: s.enabled ? "#D5AD5722" : "#0f172a", border: `1px solid ${s.enabled ? "#D5AD57" : "#334155"}`, borderRadius: 10, padding: "12px 14px", cursor: "pointer", marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <b style={{ color: s.enabled ? "#f1f5f9" : "#94a3b8", fontSize: 13 }}>Enable hotel search on the website</b>
              <span style={{ width: 34, height: 18, borderRadius: 9, background: s.enabled ? "#D5AD57" : "#334155", position: "relative" }}>
                <span style={{ position: "absolute", top: 2, left: s.enabled ? 16 : 2, width: 14, height: 14, borderRadius: "50%", background: "white" }} />
              </span>
            </div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 3 }}>Hotels and Umrah tabs search LiteAPI live instead of showing the quote form.</div>
          </div>
          <div onClick={() => setS({ ...s, flightsEnabled: !s.flightsEnabled })} style={{ background: s.flightsEnabled ? "#D5AD5722" : "#0f172a", border: `1px solid ${s.flightsEnabled ? "#D5AD57" : "#334155"}`, borderRadius: 10, padding: "12px 14px", cursor: "pointer", marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <b style={{ color: s.flightsEnabled ? "#f1f5f9" : "#94a3b8", fontSize: 13 }}>Enable LiteAPI flight search on the website</b>
              <span style={{ width: 34, height: 18, borderRadius: 9, background: s.flightsEnabled ? "#D5AD57" : "#334155", position: "relative" }}>
                <span style={{ position: "absolute", top: 2, left: s.flightsEnabled ? 16 : 2, width: 14, height: 14, borderRadius: "50%", background: "white" }} />
              </span>
            </div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 3 }}>The homepage Flights search opens LiteAPI results (/air/results) instead of the TripJack / other supplier results.</div>
          </div>
          <div style={{ maxWidth: 360, marginBottom: 12 }} onClick={(e) => e.stopPropagation()}>
            <div style={label}>Flight markup % (optional)</div>
            <input type="number" min={0} max={30} step={0.5} value={s.flightMarkupPercent} onChange={(e) => setS({ ...s, flightMarkupPercent: Number(e.target.value) })} style={input} />
            <p style={hint}>
              Customers pay LiteAPI&apos;s flight price in LiteAPI&apos;s payment form, so BILADI&apos;s profit is the markup set in the
              LiteAPI dashboard. This % overrides it per search only if LiteAPI has enabled &quot;margin editing&quot; on the account; 0 = use the dashboard markup.
            </p>
          </div>
          <p style={{ ...hint, marginBottom: 8, color: s.flightCheckoutAllowed ? "#fbbf24" : "#94a3b8" }}>
            {!s.flightsEnabled ? "Flight search is off." : s.mode === "PRODUCTION"
              ? "Flight checkout is OFF with a production key: payments would go to LiteAPI's card form, not BILADI's Saudi gateway. Customers see \"contact us\"."
              : s.flightCheckoutAllowed ? "Flight checkout is ON in sandbox: pay with test card 4242 4242 4242 4242 (no real ticket, no money)." : "Flight checkout is off."}
          </p>
          <p style={{ ...hint, marginBottom: 14, color: s.bookingAllowed ? "#fbbf24" : "#94a3b8" }}>
            {s.mode === "PRODUCTION"
              ? "Website booking is OFF with a production key until customer payment (Saudi gateway) is connected — a booking would charge the company card."
              : s.bookingAllowed ? "Website booking is ON in sandbox: bookings use LiteAPI's test card (no real reservation, no money)." : "Website booking is off."}
          </p>
          <button type="submit" disabled={state.saving} style={btn}>{state.saving ? "Saving…" : "Save LiteAPI settings"}</button>
          {state.saved && <span style={{ color: "#4ade80", marginLeft: 12, fontSize: 13 }}>Saved ✓</span>}
          {state.error && <div style={{ background: "#450a0a", color: "#fca5a5", padding: "8px 12px", borderRadius: 6, marginTop: 10, fontSize: 13 }}>{state.error}</div>}
        </form>
      )}
    </section>
  );
}

const card: React.CSSProperties = { background: "#1e293b", borderRadius: 12, padding: 24, border: "1px solid #334155" };
const label: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: "#94a3b8", marginBottom: 6 };
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: "10px 14px", background: "#0f172a", border: "1.5px solid #334155", borderRadius: 8, color: "#e2e8f0", fontSize: 14 };
const hint: React.CSSProperties = { fontSize: 12, color: "#64748b", margin: "5px 0 0" };
const code: React.CSSProperties = { background: "#0f172a", padding: "1px 6px", borderRadius: 4, fontFamily: "monospace", fontSize: 12 };
const btn: React.CSSProperties = { background: "#101D35", color: "white", border: "1px solid #D5AD57", borderRadius: 8, padding: "9px 20px", fontWeight: 700, fontSize: 13, cursor: "pointer" };
