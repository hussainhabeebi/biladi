// Customer payment history (website: /payments).
//
//   GET /api/profile/payments   the signed-in customer's payments and refunds, newest first
//
// Read-only, from the database only (no airline or payment-gateway calls). Gateway ids and raw
// gateway responses are never returned.

import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { and, desc, eq, inArray } from "drizzle-orm";
import { bookingAmendments, bookings, payments } from "@biladibooking/db/schema";
import type { Env, Variables } from "../types.js";

export const customerPaymentRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

const GATEWAY_LABEL: Record<string, string> = { NOMOD: "Card", RAZORPAY: "Card", PHONEPE: "Card / UPI", WALLET: "BILADI BOOKING wallet", MANUAL: "Bank transfer / offline" };
const REFUND_TO: Record<string, string> = { WALLET: "BILADI BOOKING wallet", NOMOD: "Original card", PHONEPE: "Original payment method", MANUAL: "Bank transfer" };

customerPaymentRoutes.get("/", async (c) => {
  const userId = c.get("userId");
  if (c.get("userRole") !== "CUSTOMER" || !userId) throw new HTTPException(403, { message: "Sign in with a customer account" });
  const db = c.get("db");

  const trips = await db.select({
    id: bookings.id, pnr: bookings.pnr, origin: bookings.origin, destination: bookings.destination, departureDate: bookings.departureDate,
  }).from(bookings)
    .where(and(eq(bookings.tenantId, c.get("tenantId")), eq(bookings.userId, userId)))
    .orderBy(desc(bookings.createdAt)).limit(200);
  if (!trips.length) return c.json({ payments: [], refunds: [] });
  const ids = trips.map((t) => t.id);
  const tripOf = new Map(trips.map((t) => [t.id, t]));

  const [payRows, refundRows] = await Promise.all([
    db.select({
      id: payments.id, bookingId: payments.bookingId, gateway: payments.gateway, amount: payments.amount, currency: payments.currency,
      status: payments.status, refundedAmount: payments.refundedAmount, createdAt: payments.createdAt,
    }).from(payments).where(inArray(payments.bookingId, ids)).orderBy(desc(payments.createdAt)),
    db.select({
      id: bookingAmendments.id, bookingId: bookingAmendments.bookingId, refundAmount: bookingAmendments.refundAmount, currency: bookingAmendments.currency,
      refundMethod: bookingAmendments.refundMethod, refundStatus: bookingAmendments.refundStatus, refundedAt: bookingAmendments.refundedAt,
      createdAt: bookingAmendments.createdAt,
    }).from(bookingAmendments)
      .where(and(inArray(bookingAmendments.bookingId, ids), eq(bookingAmendments.type, "CANCELLATION")))
      .orderBy(desc(bookingAmendments.createdAt)),
  ]);

  const trip = (id: string) => {
    const t = tripOf.get(id)!;
    return { bookingId: t.id, pnr: t.pnr, origin: t.origin, destination: t.destination, departureDate: t.departureDate };
  };
  return c.json({
    payments: payRows.map((p) => ({
      id: p.id, ...trip(p.bookingId), method: GATEWAY_LABEL[p.gateway] ?? "Payment", amount: Number(p.amount), currency: p.currency,
      status: p.status, refundedAmount: p.refundedAmount === null ? null : Number(p.refundedAmount), createdAt: p.createdAt,
    })),
    refunds: refundRows.filter((r) => r.refundAmount !== null).map((r) => ({
      id: r.id, ...trip(r.bookingId), amount: Number(r.refundAmount), currency: r.currency, refundTo: REFUND_TO[r.refundMethod] ?? "Original payment method",
      status: r.refundStatus, refundedAt: r.refundedAt, createdAt: r.createdAt,
    })),
  });
});
