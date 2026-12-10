// LiteAPI flights inside the normal results page (/search): each LiteAPI journey becomes a fare in
// the same shape as TripJack / other suppliers, so it is filtered, sorted and shown with them.
// Prices are turned into INR (the page's base currency) and shown back in the customer's currency.
// Booking a LiteAPI fare goes to /air/checkout (LiteAPI price check, passengers, payment).

import type { FxRates } from "../lib/fx";
import type { AirJourney, AirOffer, AirQuery, AirSelection } from "../lib/air";

const API = () => process.env.NEXT_PUBLIC_API_URL ?? "https://api.biladibookings.com";

/** "1 × 23 kg, 1 × 7 kg" → "23 kg"; null → "0 kg" (no bag). */
function bagText(v: string | null): string {
  if (!v) return "0 kg";
  const kg = v.match(/(\d+(?:\.\d+)?)\s*kg/i);
  return kg ? `${kg[1]} kg` : v;
}

function toInr(amount: number, currency: string, rates: FxRates): number | null {
  if (currency === "INR") return amount;
  const rate = rates[currency as keyof FxRates];
  return rate && rate > 0 ? Math.round(amount * rate * 100) / 100 : null;
}

export async function fetchLiteApiFares(q: AirQuery, rates: FxRates): Promise<any[]> {
  try {
    const res = await fetch(`${API()}/api/air/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-tenant-slug": "biladi" },
      body: JSON.stringify({ legs: q.legs, adults: q.adults, children: q.children, infants: q.infants, cabinClass: q.cabinClass }),
      cache: "no-store",
      signal: AbortSignal.timeout(40_000),
    });
    if (!res.ok) return [];          // LiteAPI flights off, or LiteAPI failed: the page shows the other suppliers
    const data = await res.json() as { journeys?: AirJourney[]; checkoutAllowed?: boolean };
    const fares: any[] = [];
    for (const j of data.journeys ?? []) {
      const leg = j.legs[0];
      if (!leg || j.legs.length !== 1) continue;
      const { offers, ...journey } = j;
      for (const offer of offers) {
        const fare = liteApiFare(q, journey, offer, rates);
        if (fare) fares.push(fare);
      }
    }
    return fares;
  } catch {
    return [];
  }
}

function liteApiFare(q: AirQuery, journey: Omit<AirJourney, "offers">, offer: AirOffer, rates: FxRates) {
  const leg = journey.legs[0];
  const total = toInr(offer.price.total, offer.price.currency, rates);
  if (total === null) return null;
  const base = toInr(offer.price.base, offer.price.currency, rates) ?? 0;
  const first = leg.segments[0];
  const selection: AirSelection = { q, offer, journey };
  return {
    id: `LA|${offer.offerId.slice(-24)}`,
    supplier: "LITEAPI",
    isBookable: true,
    airline: first.carrierCode,
    airlineName: [...new Set(leg.segments.map((s) => s.carrierName))].join(" + "),
    flightNumber: first.flightNumber,
    origin: leg.origin,
    destination: leg.destination,
    departureTime: leg.departure,
    arrivalTime: leg.arrival,
    duration: leg.durationMin ?? 0,
    stops: leg.stops,
    stopDetails: leg.segments.slice(0, -1).map((s, i) => ({
      airport: s.destination,
      layoverMinutes: Math.max(0, Math.round((Date.parse(`${leg.segments[i + 1].departure.slice(0, 19)}Z`) - Date.parse(`${s.arrival.slice(0, 19)}Z`)) / 60000)) || undefined,
    })),
    cabinClass: q.cabinClass,
    baseFare: base, taxes: Math.max(0, total - base), totalFare: total, displayPrice: total,
    currency: "INR",
    isRefundable: offer.terms.refundable === true,
    baggage: { checked: bagText(offer.baggage.checked), cabin: bagText(offer.baggage.cabin) },
    fareClass: offer.fareFamily || "",
    fareIdentifier: offer.fareFamily || "",
    seatsLeft: offer.seatsLeft ?? undefined,
    segments: leg.segments.map((s) => ({
      airline: s.carrierCode, airlineName: s.carrierName, flightNumber: s.flightNumber, origin: s.origin, destination: s.destination,
      departureTime: s.departure, arrivalTime: s.arrival, duration: s.durationMin ?? 0,
    })),
    raw: { liteapi: selection, price: offer.price },
  };
}
