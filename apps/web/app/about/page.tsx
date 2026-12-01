import type { Metadata } from "next";
import { ContactLines, LegalPage } from "../components/LegalPage";
import { BUSINESS } from "../lib/business";

export const metadata: Metadata = {
  title: "About us | BILADI BOOKING",
  description: "BILADI BOOKING is the online booking platform of BILADI LINKS Company, Riyadh, Saudi Arabia — flights, hotels, Umrah stays, transfers, holidays and travel services.",
};

export default function AboutPage() {
  return (
    <LegalPage
      current="/about"
      title="About BILADI BOOKING"
      updated={false}
      intro={<p><b>{BUSINESS.brand}</b> is the online booking site of <b>{BUSINESS.legalName}</b>, based in Riyadh, Saudi Arabia. {BUSINESS.legalStatement} Our corporate website is <a href={BUSINESS.corporateSite}>biladilinks.com</a>.</p>}
      sections={[
        { id: "what", title: "What we do", body: <>
          <p>We help you book flights, hotels, Umrah stays and travel services at fair prices, with real people to help before and after you travel.</p>
          <ul>
            <li><b>Flights</b> on domestic and international airlines, compared side by side with baggage and fare rules shown up front.</li>
            <li><b>Hotels</b> worldwide, including Makkah and Madinah hotels for Umrah.</li>
            <li><b>Airport and intercity transfers</b>, <b>car rental</b> (self-drive or with a chauffeur), <b>holiday packages</b>, <b>visa assistance</b> and <b>travel insurance</b> — tell us what you need on our <a href="/services">services page</a> and our team prepares a quote.</li>
            <li><b>Group, family and special fares</b> arranged by our team.</li>
            <li><b>Travel agencies</b> can book on our platform through the <a href="https://portal.biladibookings.com/register">agent portal</a>.</li>
          </ul>
        </> },
        { id: "how", title: "How booking works", body: <ol>
          <li>Search and compare fares; the price shown includes taxes and our service fee.</li>
          <li>Enter traveller details and pay securely online.</li>
          <li>Receive your e-ticket by email, and manage it any time in <a href="/trips">My Trips</a>.</li>
        </ol> },
        { id: "contact", title: "Contact", body: <ContactLines /> },
      ]}
    />
  );
}
