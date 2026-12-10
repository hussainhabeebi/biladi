import type { Metadata } from "next";
import "../../../stays/stays.css";
import "../../air.css";
import { AirBooking } from "../../AirViews";

export const metadata: Metadata = { title: "Your flight booking | BILADI BOOKING", robots: { index: false } };

export default async function AirBookingPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return <main className="stay-page"><AirBooking reference={ref} /></main>;
}
