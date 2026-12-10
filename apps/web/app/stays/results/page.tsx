import type { Metadata } from "next";
import "../stays.css";
import { StayResults } from "../StayViews";
import { queryFrom } from "../../lib/stays";

export const metadata: Metadata = { title: "Hotel results | BILADI BOOKING", robots: { index: false } };

export default async function ResultsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = queryFrom(await searchParams);
  if (!q || !q.city) return <main className="stay-page"><div className="stay-shell"><div className="stay-msg">Please <a href="/stays">start a new hotel search</a>.</div></div></main>;
  return <main className="stay-page"><StayResults q={q} /></main>;
}
