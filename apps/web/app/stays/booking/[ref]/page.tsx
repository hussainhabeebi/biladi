import type { Metadata } from "next";
import "../../stays.css";
import { StayBooking } from "../../StayViews";

export const metadata: Metadata = { title: "Your hotel booking | BILADI BOOKING", robots: { index: false } };

export default async function BookingPage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ key?: string }> }) {
  const { ref } = await params;
  const { key } = await searchParams;
  return <main className="stay-page">{key ? <StayBooking reference={ref} accessKey={key} /> : <div className="stay-shell"><div className="stay-msg">Booking link is incomplete.</div></div>}</main>;
}
