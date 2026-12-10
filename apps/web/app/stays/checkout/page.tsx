import type { Metadata } from "next";
import "../stays.css";
import { StayCheckout } from "../StayViews";

export const metadata: Metadata = { title: "Complete your hotel booking | BILADI BOOKING", robots: { index: false } };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ pb?: string }> }) {
  const { pb } = await searchParams;
  return <main className="stay-page">{pb ? <StayCheckout prebookId={pb} /> : <div className="stay-shell"><div className="stay-msg">Please <a href="/stays">choose a hotel</a> first.</div></div>}</main>;
}
