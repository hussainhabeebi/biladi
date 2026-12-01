import "./homepage.css";
import SearchWidget from "./components/SearchWidget";
import HeroBanner from "./components/HeroBanner";
import PopularRoutes from "./components/PopularRoutes";
import ServiceIcon from "./components/ServiceIcon";
import { HOTELS_ENABLED } from "./lib/features";
import { SERVICES, serviceHref } from "./lib/services";
import { BUSINESS } from "./lib/business";
import type { ReactNode } from "react";

const benefits = [
  { icon: "⚡", symbol: "fare", title: "Flight comparison", text: "Compare fares from connected flight suppliers." },
  { icon: "🧳", symbol: "baggage", title: "Baggage made clear", text: "See duration, stops and baggage before choosing." },
  { icon: "📷", symbol: "passport", title: "Scan your passport", text: "Scan your passport to prefill passenger details for review." },
  { icon: "💬", symbol: "updates", title: "WhatsApp updates", text: "Continue your booking and receive ticket updates in chat." },
];

function BenefitSymbol({ symbol }: { symbol: string }) {
  const paths: Record<string, ReactNode> = {
    fare: <><path d="M3 7h18M3 12h12M3 17h9" /><path d="m16 16 2 2 4-5" /></>,
    baggage: <><rect x="4" y="7" width="16" height="14" rx="2" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M9 11v6m6-6v6" /></>,
    passport: <><rect x="5" y="2" width="14" height="20" rx="2" /><circle cx="12" cy="11" r="3" /><path d="M9 11h6m-3-3v6M9 17h6" /></>,
    updates: <><path d="M20 11.5a8 8 0 0 1-8 8 8.5 8.5 0 0 1-3.5-.8L4 20l1.3-4.5A8 8 0 1 1 20 11.5Z" /><path d="M9 11h6m-6 3h4" /></>,
  };
  return <svg className="benefit-symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[symbol]}</svg>;
}

const steps = [
  ["01", "Search", "Tell us your route and travel date."],
  ["02", "Compare", "Choose from the best, cheapest and fastest flights."],
  ["03", "Confirm", "Scan passports or enter passenger details manually."],
  ["04", "Pay & fly", "Pay securely and receive your ticket."],
];

export default function HomePage() {
  return (
    <main className="home-phase1">
      <HeroBanner banners={[]} />
      <section id="flight-search" className="home-shell search-overlap">
        <h2 className="section-kicker book-flight-title">Book your Flight</h2>
        <SearchWidget />
      </section>

      {/* Every service from the brief: flights book online, the rest open a quote form. */}
      <section className="home-shell home-services" aria-labelledby="home-services-title">
        <div className="section-kicker">MORE THAN FLIGHTS</div>
        <h2 id="home-services-title" className="home-title">Everything for your trip</h2>
        <div className="home-service-grid">
          {SERVICES.map((s) => (
            <a key={s.key} href={serviceHref(s)} className="home-service">
              <span className="home-service-icon"><ServiceIcon service={s.key} /></span>
              <span className="home-service-name">{s.title}</span>
              <span className="home-service-tag">{s.href ? "Book online" : "Free quote"}</span>
            </a>
          ))}
        </div>
      </section>

      {/* Trust bar */}
      <div className="trust-bar" aria-label="Booking information">
        <div className="trust-item"><span className="trust-item-icon" aria-hidden="true">▣</span> Secure payments</div>
        <div className="trust-item"><span className="trust-item-icon" aria-hidden="true">✓</span> E-ticket delivery</div>
        <div className="trust-item"><span className="trust-item-icon" aria-hidden="true">◉</span> WhatsApp support</div>
        <div className="trust-item"><span className="trust-item-icon" aria-hidden="true">↻</span> Clear cancellation rules</div>

      </div>

      {/* Manage booking strip */}
      <div className="manage-strip">
        <div>
          <h3>Already booked?</h3>
          <p>Find your booking, view trip details and access your travel documents.</p>
        </div>
        <div className="manage-strip-actions">
          <a href="/trips/find" className="manage-btn manage-btn-primary">Manage booking</a>
        </div>
      </div>

      <section className="home-shell popular-routes-section">
        <div className="section-heading-row">
          <div>
            <div className="section-kicker">FIND YOUR NEXT DESTINATION</div>
            <h2 className="home-title">Your Journey. Our Commitment.</h2>
          </div>
        </div>
        <PopularRoutes routes={[]} />
        <a href="#flight-search" className="text-link">Choose another route →</a>
      </section>

      <section className="home-shell deal-cards-section">
        <div className="section-kicker">PLAN WITH BILADI</div>
        <h2 className="home-title">A little more for your journey.</h2>
        <div className="biladi-offers">
          <a href="#flight-search" className="biladi-offer"><span className="offer-number">01 / FLIGHTS</span><h3>Where to next?</h3><p>Domestic and international flights from Saudi Arabia.</p><span className="offer-link">Plan your journey <span aria-hidden="true">↗</span></span></a>
          <a href="/services?type=UMRAH_HOTEL#enquiry" className="biladi-offer biladi-offer-gold"><span className="offer-number">02 / UMRAH</span><h3>Stay close to the Haram.</h3><p>Makkah and Madinah hotels within walking distance, with transfers from Jeddah and Madinah airports.</p><span className="offer-link">Get an Umrah quote <span aria-hidden="true">↗</span></span></a>
          {HOTELS_ENABLED && <a href="/hotels" className="biladi-offer biladi-offer-light"><span className="offer-number">03 / NEW HORIZONS</span><h3>Find your next stay.</h3><p>Find a place to settle in, wherever you land.</p><span className="offer-link">Explore hotels <span aria-hidden="true">↗</span></span></a>}
        </div>
      </section>

      <section className="home-shell benefits-section">
        <div className="section-kicker">Built for easier booking</div>
        <h2 className="home-title">The details that make travel easier.</h2>
        <div className="benefit-grid">
          {benefits.map((item) => (
            <article className="benefit-card" key={item.title}>

              <span className="benefit-icon-desktop"><BenefitSymbol symbol={item.symbol} /></span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="journey-section">
        <div className="home-shell">
          <div className="section-kicker light">Simple from search to ticket</div>
          <h2 className="home-title light">Your booking, step by step</h2>
          <div className="journey-grid">
            {steps.map(([number, title, text]) => (
              <article className="journey-card" key={number}>
                <span>{number}</span><h3>{title}</h3><p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-shell"><div className="wa-cta"><div><div className="section-kicker light">PLANNING SOMETHING BIGGER?</div><h2>Talk to a travel expert.</h2><p>Family trips, groups, Umrah and holidays — message us and a real person in Riyadh will help.</p></div><div className="wa-cta-actions"><a href={`${BUSINESS.whatsappHref}?text=${encodeURIComponent("Hello BILADI BOOKING, I need help planning a trip.")}`} target="_blank" rel="noopener">Chat on WhatsApp <span aria-hidden="true">↗</span></a><a href="/services#enquiry" className="wa-cta-alt">Request a quote <span aria-hidden="true">↗</span></a></div></div></section>
    </main>
  );
}
