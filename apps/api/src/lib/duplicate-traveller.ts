// Same traveller already booked on the same route and date. Airlines (and TripJack) reject a
// second booking for the same name on the same flight, so the website checks this while the
// customer fills in traveller details — before any fare review or payment — instead of
// failing after payment.

import { and, eq, inArray, sql } from "drizzle-orm";
import { bookingPassengers, bookings, payments } from "@biladibooking/db/schema";
import type { Variables } from "../types.js";

type Db = Variables["db"];

export interface TravellerTrip { origin: string; destination: string; departureDate: string; names: string[] }

export const normName = (n: string) => n.toLowerCase().normalize("NFKD").replace(/[^a-z\s]/g, "").replace(/\s+/g, " ").trim();

/** The first of `names` that already has an active booking on this route and date, or null. */
export async function findDuplicateTraveller(db: Db, tenantId: string, trip: TravellerTrip): Promise<string | null> {
  const names = trip.names.map((n) => n.trim()).filter((n) => normName(n).includes(" "));
  if (!names.length || !/^\d{4}-\d{2}-\d{2}/.test(trip.departureDate)) return null;
  const day = trip.departureDate.slice(0, 10);
  const rows = await db.select({ id: bookings.id, status: bookings.status }).from(bookings)
    .where(and(eq(bookings.tenantId, tenantId), eq(bookings.origin, trip.origin.toUpperCase()), eq(bookings.destination, trip.destination.toUpperCase()),
      sql`substr(${bookings.departureDate}, 1, 10) = ${day}`,
      inArray(bookings.status, ["HELD", "PAYMENT_PENDING", "CONFIRMED", "TICKETED"])));
  if (!rows.length) return null;
  // An unpaid PAYMENT_PENDING booking (customer left the payment page) is not a real booking.
  const pending = rows.filter((r) => r.status === "PAYMENT_PENDING").map((r) => r.id);
  const paid = pending.length
    ? new Set((await db.select({ id: payments.bookingId }).from(payments)
      .where(and(inArray(payments.bookingId, pending), eq(payments.status, "SUCCESS")))).map((p) => p.id))
    : new Set<string>();
  const active = rows.filter((r) => r.status !== "PAYMENT_PENDING" || paid.has(r.id)).map((r) => r.id);
  if (!active.length) return null;
  const pax = await db.select({ first: bookingPassengers.firstName, last: bookingPassengers.lastName }).from(bookingPassengers)
    .where(inArray(bookingPassengers.bookingId, active));
  const seen = new Set(pax.map((p) => normName(`${p.first} ${p.last}`)));
  return names.find((n) => seen.has(normName(n))) ?? null;
}

export const duplicateMessage = (name: string) =>
  `${name} already has a booking on this route and date. The airline doesn't allow the same traveller to be booked twice — check My Trips, or change the traveller or the date.`;
