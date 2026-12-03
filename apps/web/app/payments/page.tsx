"use client";

import { useEffect, useState } from "react";
import { apiCall, inr, readCustomerToken } from "../lib/customer-api";
import styles from "../trips/trips.module.css";

// Payment history (brief: "Payment history"). Reads GET /api/profile/payments: every payment and
// refund on the signed-in customer's bookings, newest first.

interface Payment {
  id: string; bookingId: string; pnr: string | null; origin: string; destination: string; departureDate: string | null;
  method: string; amount: number; currency: string; status: string; refundedAmount: number | null; createdAt: string;
}
interface Refund {
  id: string; bookingId: string; pnr: string | null; origin: string; destination: string; departureDate: string | null;
  amount: number; currency: string; refundTo: string; status: string; refundedAt: string | null; createdAt: string;
}

const PAY_STATUS: Record<string, { label: string; color: string; bg: string }> = {
  SUCCESS:        { label: "Paid",              color: "#166534", bg: "#dcfce7" },
  PENDING:        { label: "Pending",           color: "#92400e", bg: "#fef3c7" },
  FAILED:         { label: "Failed",            color: "#991b1b", bg: "#fee2e2" },
  REFUNDED:       { label: "Refunded",          color: "#101D35", bg: "#f5f1e6" },
  PARTIAL_REFUND: { label: "Partly refunded",   color: "#101D35", bg: "#f5f1e6" },
};
const REFUND_STATUS: Record<string, { label: string; color: string; bg: string }> = {
  DONE:            { label: "Refunded",      color: "#166534", bg: "#dcfce7" },
  PENDING:         { label: "Pending",       color: "#92400e", bg: "#fef3c7" },
  PROCESSING:      { label: "In progress",   color: "#92400e", bg: "#fef3c7" },
  MANUAL_REQUIRED: { label: "In progress",   color: "#92400e", bg: "#fef3c7" },
  FAILED:          { label: "Contact us",    color: "#991b1b", bg: "#fee2e2" },
};
const day = (v: string | null) => (v ? new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");

function Badge({ s }: { s: { label: string; color: string; bg: string } }) {
  return <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, color: s.color, background: s.bg }}>{s.label}</span>;
}

export default function PaymentsPage() {
  const [state, setState] = useState<"loading" | "signedOut" | "unavailable" | "error" | "ready">("loading");
  const [data, setData] = useState<{ payments: Payment[]; refunds: Refund[] }>({ payments: [], refunds: [] });
  const [error, setError] = useState("");

  useEffect(() => {
    if (!readCustomerToken()) { setState("signedOut"); return; }
    apiCall<{ payments: Payment[]; refunds: Refund[] }>("/api/profile/payments")
      .then((d) => { setData(d); setState("ready"); })
      .catch((e) => {
        if (e.status === 401 || e.status === 403) setState("signedOut");
        else if (e.status === 404) setState("unavailable");   // server not updated yet
        else { setError(e.message); setState("error"); }
      });
  }, []);

  const totalPaid = data.payments.filter((p) => p.status !== "PENDING" && p.status !== "FAILED");

  return <main className={styles.page}><div className={styles.container}>
    <header className={styles.hero}>
      <img className={styles.heroImage} src="/trips/airplane-wing-clouds.webp" alt="" width="2048" height="694" />
      <div className={styles.heroContent}><h1>Payment history</h1><p>Your payments and refunds for every booking</p></div>
    </header>

    {state === "loading" && <div className={styles.message} role="status">Loading your payments…</div>}

    {state === "signedOut" && <section className={styles.message}>
      <h2>Sign in to see your payments</h2><p>Payments for bookings made with your account appear here.</p>
      <div className={styles.actions}>
        <a className={styles.primaryAction} href="/login?next=/payments">Sign in</a>
        <a className={styles.secondaryAction} href="/trips/find">Find a guest booking</a>
      </div>
    </section>}

    {state === "unavailable" && <section className={styles.message}>
      <h2>Payment history is coming soon</h2><p>Meanwhile, open any trip in My Trips to see what you paid and any refund.</p>
      <div className={styles.actions}><a className={styles.primaryAction} href="/trips">Go to My Trips</a></div>
    </section>}

    {state === "error" && <div className={styles.message} role="alert">{error || "We couldn't load your payments."}</div>}

    {state === "ready" && data.payments.length === 0 && data.refunds.length === 0 && <section className={styles.message}>
      <h2>No payments yet</h2><p>When you pay for a booking, it will appear here.</p>
      <div className={styles.actions}><a className={styles.primaryAction} href="/#flight-search">Search flights</a></div>
    </section>}

    {state === "ready" && (data.payments.length > 0 || data.refunds.length > 0) && <>
      <section className="pay-section" aria-labelledby="pay-title">
        <h2 id="pay-title">Payments <small>{totalPaid.length} completed</small></h2>
        <div className="pay-table-wrap"><table className="pay-table">
          <thead><tr><th>Date</th><th>Trip</th><th>Method</th><th>Status</th><th className="num">Amount</th></tr></thead>
          <tbody>{data.payments.map((p) => (
            <tr key={p.id}>
              <td>{day(p.createdAt)}</td>
              <td><a href={`/trips/${p.bookingId}`}>{p.origin} → {p.destination}</a><small>{p.pnr ? `PNR ${p.pnr}` : "No PNR yet"} · {day(p.departureDate)}</small></td>
              <td>{p.method}</td>
              <td><Badge s={PAY_STATUS[p.status] ?? { label: p.status, color: "#334155", bg: "#f1f5f9" }} /></td>
              <td className="num">{inr(p.amount, p.currency)}{p.refundedAmount ? <small>−{inr(p.refundedAmount, p.currency)} refunded</small> : null}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>

      {data.refunds.length > 0 && <section className="pay-section" aria-labelledby="refund-title">
        <h2 id="refund-title">Refunds</h2>
        <div className="pay-table-wrap"><table className="pay-table">
          <thead><tr><th>Requested</th><th>Trip</th><th>Refund to</th><th>Status</th><th className="num">Amount</th></tr></thead>
          <tbody>{data.refunds.map((r) => (
            <tr key={r.id}>
              <td>{day(r.createdAt)}{r.refundedAt ? <small>Refunded {day(r.refundedAt)}</small> : null}</td>
              <td><a href={`/trips/${r.bookingId}`}>{r.origin} → {r.destination}</a><small>{r.pnr ? `PNR ${r.pnr}` : ""}</small></td>
              <td>{r.refundTo}</td>
              <td><Badge s={REFUND_STATUS[r.status] ?? { label: r.status, color: "#334155", bg: "#f1f5f9" }} /></td>
              <td className="num">{inr(r.amount, r.currency)}</td>
            </tr>
          ))}</tbody>
        </table></div>
        <p className="pay-note">Banks can take several working days to show a card refund. Questions? <a href="/contact">Contact support</a>.</p>
      </section>}
    </>}
  </div></main>;
}
