import type { Metadata } from "next";
import "../../stays/stays.css";
import "../air.css";
import { AirResults } from "../AirViews";
import { airQueryFrom } from "../../lib/air";

export const metadata: Metadata = { title: "Flight results | BILADI BOOKING", robots: { index: false } };

export default async function AirResultsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = airQueryFrom(await searchParams);
  if (!q) return <main className="stay-page"><div className="stay-shell"><div className="stay-msg">Please <a href="/#flight-search">start a new flight search</a>.</div></div></main>;
  return <main className="stay-page"><AirResults q={q} /></main>;
}
