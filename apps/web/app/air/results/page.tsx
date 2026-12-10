import { redirect } from "next/navigation";

// Old LiteAPI-only results page. LiteAPI flights are now shown together with the other
// suppliers on /search (one way) and /search/journey (round trip / multi-city), so old
// links and open tabs are sent there with the same search.
export default async function AirResultsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) for (const one of Array.isArray(v) ? v : v == null ? [] : [v]) params.append(k, one);
  const tripType = params.get("tripType");
  redirect(`${tripType === "ROUNDTRIP" || tripType === "MULTICITY" ? "/search/journey" : "/search"}?${params}`);
}
