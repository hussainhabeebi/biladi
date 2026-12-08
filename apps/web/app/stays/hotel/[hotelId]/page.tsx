import type { Metadata } from "next";
import "../../stays.css";
import { StayHotel } from "../../StayViews";
import { queryFrom } from "../../../lib/stays";

export const metadata: Metadata = { title: "Hotel rooms | BILADI BOOKING", robots: { index: false } };

export default async function HotelPage({ params, searchParams }: { params: Promise<{ hotelId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { hotelId } = await params;
  const q = queryFrom(await searchParams);
  if (!q || !/^[A-Za-z0-9_-]{2,40}$/.test(hotelId)) return <main className="stay-page"><div className="stay-shell"><div className="stay-msg">Please <a href="/stays">start a new hotel search</a>.</div></div></main>;
  return <main className="stay-page"><StayHotel hotelId={hotelId} q={q} /></main>;
}
