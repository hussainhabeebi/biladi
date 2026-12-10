import type { Metadata } from "next";
import "../../stays/stays.css";
import "../air.css";
import { AirCheckout } from "../AirViews";

export const metadata: Metadata = { title: "Flight checkout | BILADI BOOKING", robots: { index: false } };

export default function AirCheckoutPage() {
  return <main className="stay-page"><AirCheckout /></main>;
}
