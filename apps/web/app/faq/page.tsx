import type { Metadata } from "next";
import { ContactLines, LegalPage } from "../components/LegalPage";
import { BUSINESS } from "../lib/business";

export const metadata: Metadata = {
  title: "Help centre & FAQ | BILADI BOOKING",
  description: "Answers about booking flights, Umrah hotels, transfers and holidays with BILADI BOOKING: payment, e-tickets, changes, cancellations, refunds, baggage and support.",
};

// Questions and answers. Plain text answers also feed the FAQPage structured data below,
// so Google can show them in search results. Keep answers true to how the site works today.
const FAQ: { group: string; id: string; items: { q: string; a: string; links?: React.ReactNode }[] }[] = [
  { group: "Booking", id: "booking", items: [
    { q: "How do I book a flight?", a: "Search with your route, dates and travellers, compare the fares, choose one and enter the traveller details exactly as in the passport. Review the price, pay securely and you will receive your booking confirmation and e-ticket by email." },
    { q: "Do I need an account to book?", a: "No. You can book as a guest with your email and mobile number. With an account you see all your trips in one place and can save traveller details for next time.", links: <a href="/account">Go to My account</a> },
    { q: "How do I book Umrah hotels, transfers, car rental, holidays or visa help?", a: "Choose the service on the homepage or the Services page and send the short quote form. Our team in Riyadh checks availability and replies with options and prices on WhatsApp, phone or email. There is nothing to pay until you approve an option.", links: <a href="/services">Request a free quote</a> },
    { q: "Can you help with group or special fares?", a: "Yes. For groups, families and complex routes, send a flights request on the Services page or message us on WhatsApp and our team will prepare options." },
  ] },
  { group: "Prices and payment", id: "payment", items: [
    { q: "What currency are prices in?", a: "Prices are shown in Saudi riyals (SAR) by default; you can change the currency at the top of the page. If your card is charged in a different currency, the exact amount charged is shown before you pay." },
    { q: "How can I pay?", a: "By credit or debit card through our secure payment partner. The payment options available for your booking are shown at checkout. We never see or store your full card number." },
    { q: "Is the price final?", a: "Fares change often. We check the price with the airline again before you pay, and if it has changed we tell you before charging. The price is guaranteed once the ticket is issued." },
  ] },
  { group: "Tickets and your trip", id: "tickets", items: [
    { q: "When do I get my e-ticket?", a: "Your e-ticket is emailed to you as soon as it is issued — usually within minutes, sometimes a little longer when our team issues it. You can also download it any time from My Trips." },
    { q: "How do I find my booking?", a: "Open My Trips. If you booked as a guest, use “Find my booking” with your PNR or booking reference and the email used when booking.", links: <a href="/trips/find">Find my booking</a> },
    { q: "How much baggage can I take?", a: "The baggage allowance is shown with each fare before you book and on your e-ticket. Where an airline has not confirmed the allowance we say so. Our travel assistance page lists general airline rules.", links: <a href="/travel-check">Travel assistance</a> },
    { q: "Do I need a visa?", a: "You are responsible for valid passports, visas and health documents for every country you travel to or through. Our team can help with visa requirements and applications — send a Visa assistance request.", links: <a href="/services?type=VISA#enquiry">Visa assistance</a> },
  ] },
  { group: "Changes, cancellations and refunds", id: "changes", items: [
    { q: "Can I change or cancel my booking?", a: "Open the trip in My Trips to request a date change, a name correction, extra baggage or a cancellation, or contact us on WhatsApp. Airline rules and charges apply and depend on the fare you booked." },
    { q: "How do refunds work?", a: "If a booking is cancelled, the refund is the amount paid minus airline or supplier cancellation charges and any non-refundable service fee. It goes back to your original payment method; banks can take several working days to show it.", links: <a href="/refund-policy">Cancellation & Refund Policy</a> },
  ] },
  { group: "Account, privacy and support", id: "support", items: [
    { q: "How do you protect my details?", a: "The website uses encrypted connections, payments are handled by our payment partner, and we share your details only with the airlines, hotels and partners needed for your booking.", links: <><a href="/privacy">Privacy Policy</a> · <a href="/cookie-policy">Cookie Policy</a></> },
    { q: "How can I contact you?", a: `Message us on WhatsApp or call ${BUSINESS.phone}, or email ${BUSINESS.email}. Our team is in Riyadh, Saudi Arabia.` },
  ] },
];

export default function FaqPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.flatMap((g) => g.items).map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LegalPage
        current="/faq"
        title="Help centre & FAQ"
        updated={false}
        intro={<p>Quick answers about booking with {BUSINESS.brand}. Can&apos;t find what you need? <a href={BUSINESS.whatsappHref} target="_blank" rel="noopener">Message us on WhatsApp</a> — a real person in Riyadh will help.</p>}
        sections={[
          ...FAQ.map((g) => ({ id: g.id, title: g.group, body: <>{g.items.map((i) => (
            <details key={i.q} className="faq-item">
              <summary>{i.q}</summary>
              <p>{i.a}{i.links ? <> {i.links}</> : null}</p>
            </details>
          ))}</> })),
          { id: "contact", title: "Still need help?", body: <ContactLines /> },
        ]}
      />
    </>
  );
}
