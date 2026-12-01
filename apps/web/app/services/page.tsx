import type { Metadata } from "next";
import "./services.css";
import EnquiryForm from "./EnquiryForm";
import ServiceIcon from "../components/ServiceIcon";
import { BUSINESS } from "../lib/business";
import { SERVICES, serviceByKey, serviceHref, type ServiceKey } from "../lib/services";

export const metadata: Metadata = {
  title: "Travel services | BILADI BOOKING",
  description: "Umrah hotels in Makkah and Madinah, airport and intercity transfers, car rental with or without a chauffeur, holiday packages, visa assistance and travel insurance — get a free quote from BILADI BOOKING, Riyadh.",
};

const steps = [
  ["Tell us what you need", "Pick a service and share your dates and travellers. It takes about a minute."],
  ["Get your quote", "Our Riyadh team checks live availability and sends you clear options and prices."],
  ["Confirm and travel", "Approve the option you like, pay securely and receive your voucher or ticket."],
];

export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const initial: ServiceKey = (serviceByKey(type?.toUpperCase())?.key ?? "UMRAH_HOTEL");
  return (
    <main className="svc-page">
      <section className="svc-hero">
        <p className="svc-kicker">TRAVEL SERVICES</p>
        <h1>Everything for your journey, in one place</h1>
        <p>Flights online, and a dedicated team for Umrah stays, transfers, car rental, holidays, visas and insurance.</p>
      </section>

      <section className="svc-shell" aria-labelledby="svc-list-title">
        <h2 id="svc-list-title" className="svc-sr">Our services</h2>
        <div className="svc-cards">
          {SERVICES.map((s) => (
            <a key={s.key} className="svc-card" href={serviceHref(s)}>
              <span className="svc-card-icon"><ServiceIcon service={s.key} /></span>
              <h3>{s.title}</h3>
              <p>{s.short}</p>
              <span className="svc-card-cta">{s.href ? "Book online" : "Get a quote"} <span aria-hidden="true">→</span></span>
            </a>
          ))}
        </div>
      </section>

      <section id="enquiry" className="svc-shell svc-enquiry" aria-labelledby="enquiry-title">
        <div className="svc-enquiry-side">
          <p className="svc-kicker">FREE QUOTE</p>
          <h2 id="enquiry-title">Tell us about your trip</h2>
          <ol className="svc-steps">
            {steps.map(([t, d], i) => <li key={t}><span>{i + 1}</span><div><b>{t}</b><p>{d}</p></div></li>)}
          </ol>
          <div className="svc-help">
            <b>Prefer to talk?</b>
            <a href={BUSINESS.whatsappHref} target="_blank" rel="noopener">WhatsApp {BUSINESS.phone}</a>
            <a href={BUSINESS.phoneHref}>Call {BUSINESS.phone}</a>
            <small>{BUSINESS.hours}</small>
          </div>
        </div>
        <div className="svc-enquiry-form">
          <EnquiryForm initial={initial} />
        </div>
      </section>
    </main>
  );
}
