import type { Metadata } from "next";
import "./stays.css";
import StaySearchForm from "./StaySearchForm";
import { queryFrom } from "../lib/stays";

export const metadata: Metadata = {
  title: "Hotels & Umrah hotels | BILADI BOOKING",
  description: "Book hotels worldwide and Umrah hotels in Makkah and Madinah with live prices — BILADI BOOKING, Riyadh.",
};

export default async function StaysPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = queryFrom(sp);
  const city = (Array.isArray(sp.city) ? sp.city[0] : sp.city) ?? "Makkah";
  const cc = (Array.isArray(sp.cc) ? sp.cc[0] : sp.cc) ?? "SA";
  return (
    <main className="stay-page">
      <section className="stay-hero"><p className="stay-kicker">HOTELS &amp; UMRAH STAYS</p><h1>Find your stay</h1><p>Live prices for hotels worldwide, and Makkah and Madinah hotels close to the Haram.</p></section>
      <div className="stay-shell stay-search-card"><StaySearchForm initialCity={city} initialCc={cc} initial={q ?? undefined} /></div>
    </main>
  );
}
