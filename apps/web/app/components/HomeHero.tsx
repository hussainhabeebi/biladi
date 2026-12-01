"use client";

import { useEffect, useRef, useState } from "react";
import SearchWidget from "./SearchWidget";
import ServiceIcon from "./ServiceIcon";
import EnquiryForm from "../services/EnquiryForm";
import "../services/services.css";
import type { ServiceKey } from "../lib/services";

// Homepage hero: brand headline, a row of service tabs and one search card under it.
// Flights search online; every other tab opens that service's quick quote form in the card.
const TABS: { key: ServiceKey; label: string; slug: string }[] = [
  { key: "FLIGHT",      label: "Flights",    slug: "flights" },
  { key: "HOTEL",       label: "Hotels",     slug: "hotels" },
  { key: "UMRAH_HOTEL", label: "Umrah",      slug: "umrah" },
  { key: "TRANSFER",    label: "Transfers",  slug: "transfers" },
  { key: "CAR_RENTAL",  label: "Car rental", slug: "cars" },
  { key: "HOLIDAY",     label: "Holidays",   slug: "holidays" },
  { key: "VISA",        label: "Visa",       slug: "visa" },
  { key: "INSURANCE",   label: "Insurance",  slug: "insurance" },
];

export default function HomeHero() {
  const [active, setActive] = useState<ServiceKey>("FLIGHT");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // /?tab=umrah opens that tab (links from WhatsApp, ads and the AI CRM).
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("tab");
    const tab = TABS.find((t) => t.slug === slug);
    if (tab) setActive(tab.key);
  }, []);

  function choose(key: ServiceKey) {
    setActive(key);
    const slug = TABS.find((t) => t.key === key)!.slug;
    const url = new URL(window.location.href);
    if (key === "FLIGHT") url.searchParams.delete("tab"); else url.searchParams.set("tab", slug);
    window.history.replaceState(null, "", url);
  }

  function onKeyDown(e: React.KeyboardEvent, i: number) {
    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const to = e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : dir ? (i + dir + TABS.length) % TABS.length : -1;
    if (to < 0) return;
    e.preventDefault();
    choose(TABS[to].key);
    tabRefs.current[to]?.focus();
  }

  const current = TABS.find((t) => t.key === active)!;
  return (
    <>
      <section className="bh-hero" aria-labelledby="home-heading">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="bh-hero-photo" src="/hero/biladi-client-aircraft.webp" alt="" width="2048" height="682" fetchPriority="high" />
        <div className="bh-hero-copy">
          <p className="bh-kicker">BILADI BOOKING · RIYADH, SAUDI ARABIA</p>
          <h1 id="home-heading">Your Journey. <span>Our Commitment.</span></h1>
          <p>Flights, Umrah stays, transfers and holidays — booked online, backed by a team you can talk to.</p>
        </div>
        <div className="bh-tabs" role="tablist" aria-label="What would you like to book?">
          {TABS.map((t, i) => (
            <button key={t.key} ref={(el) => { tabRefs.current[i] = el; }} type="button" role="tab" id={`bh-tab-${t.slug}`}
              aria-selected={active === t.key} aria-controls="bh-panel" tabIndex={active === t.key ? 0 : -1}
              className={`bh-tab${active === t.key ? " is-active" : ""}`} onClick={() => choose(t.key)} onKeyDown={(e) => onKeyDown(e, i)}>
              <ServiceIcon service={t.key} size={20} /><span>{t.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section id="flight-search" className="bh-card-wrap" aria-label="Search and book">
        <div className="bh-card" role="tabpanel" id="bh-panel" aria-labelledby={`bh-tab-${current.slug}`}>
          {active === "FLIGHT" ? <SearchWidget /> : <EnquiryForm key={active} initial={active} compact />}
        </div>
      </section>
    </>
  );
}
