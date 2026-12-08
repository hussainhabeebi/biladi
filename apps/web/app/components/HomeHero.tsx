"use client";

import { useEffect, useRef, useState } from "react";
import SearchWidget from "./SearchWidget";
import ServiceIcon from "./ServiceIcon";
import EnquiryForm from "../services/EnquiryForm";
import "../services/services.css";
import StaySearchForm from "../stays/StaySearchForm";
import "../stays/stays.css";
import { fetchStayConfig } from "../lib/stays";
import { fetchAirConfig } from "../lib/air";
import type { ServiceKey } from "../lib/services";
import { useT } from "./LangProvider";
import { dirOf } from "../lib/i18n";

// Homepage hero: brand headline, a row of service tabs and one search card under it.
// Flights search online; every other tab opens that service's quick quote form in the card.
const TABS: { key: ServiceKey; label: string; labelAr: string; slug: string }[] = [
  { key: "FLIGHT",      label: "Flights",    labelAr: "الطيران",         slug: "flights" },
  { key: "HOTEL",       label: "Hotels",     labelAr: "الفنادق",         slug: "hotels" },
  { key: "UMRAH_HOTEL", label: "Umrah",      labelAr: "العمرة",          slug: "umrah" },
  { key: "TRANSFER",    label: "Transfers",  labelAr: "التنقلات",        slug: "transfers" },
  { key: "CAR_RENTAL",  label: "Car rental", labelAr: "تأجير السيارات",  slug: "cars" },
  { key: "HOLIDAY",     label: "Holidays",   labelAr: "العطلات",         slug: "holidays" },
  { key: "VISA",        label: "Visa",       labelAr: "التأشيرات",       slug: "visa" },
  { key: "INSURANCE",   label: "Insurance",  labelAr: "التأمين",         slug: "insurance" },
];

export default function HomeHero() {
  const { lang, t } = useT();
  const dir = dirOf(lang);
  const [active, setActive] = useState<ServiceKey>("FLIGHT");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  // Hotels / Umrah tabs: live LiteAPI search when Admin has it on; otherwise the quote form.
  const [staysOn, setStaysOn] = useState(false);
  useEffect(() => { void fetchStayConfig().then((c) => setStaysOn(Boolean(c?.enabled))); }, []);
  // Flights tab: LiteAPI results when Admin turned LiteAPI flights on; otherwise the usual /search.
  const [airOn, setAirOn] = useState(false);
  useEffect(() => { void fetchAirConfig().then((c) => setAirOn(Boolean(c?.enabled))); }, []);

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
    const fwd = lang === "ar" ? "ArrowLeft" : "ArrowRight", back = lang === "ar" ? "ArrowRight" : "ArrowLeft";
    const step = e.key === fwd ? 1 : e.key === back ? -1 : 0;
    const to = e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : step ? (i + step + TABS.length) % TABS.length : -1;
    if (to < 0) return;
    e.preventDefault();
    choose(TABS[to].key);
    tabRefs.current[to]?.focus();
  }

  const current = TABS.find((t) => t.key === active)!;
  return (
    <>
      <section className="bh-hero" aria-labelledby="home-heading" lang={lang} dir={dir}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="bh-hero-photo" src="/hero/biladi-client-aircraft.webp" alt="" width="2048" height="682" fetchPriority="high" />
        <div className="bh-hero-copy">
          <p className="bh-kicker">{t("hero.kicker")}</p>
          <h1 id="home-heading">{t("hero.title1")} <span>{t("hero.title2")}</span></h1>
          <p>{t("hero.sub")}</p>
        </div>
        <div className="bh-tabs" role="tablist" aria-label={t("hero.tabsAria")}>
          {TABS.map((tab, i) => (
            <button key={tab.key} ref={(el) => { tabRefs.current[i] = el; }} type="button" role="tab" id={`bh-tab-${tab.slug}`}
              aria-selected={active === tab.key} aria-controls="bh-panel" tabIndex={active === tab.key ? 0 : -1}
              className={`bh-tab${active === tab.key ? " is-active" : ""}`} onClick={() => choose(tab.key)} onKeyDown={(e) => onKeyDown(e, i)}>
              <ServiceIcon service={tab.key} size={20} /><span>{lang === "ar" ? tab.labelAr : tab.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section id="flight-search" className="bh-card-wrap" aria-label={t("hero.cardAria")} lang={lang} dir={dir}>
        <div className="bh-card" role="tabpanel" id="bh-panel" aria-labelledby={`bh-tab-${current.slug}`}>
          {/* The flight search is not translated yet: it keeps English left-to-right inside Arabic pages. */}
          {active === "FLIGHT" ? <div lang="en" dir="ltr"><SearchWidget liteApi={airOn} /></div>
            : staysOn && (active === "HOTEL" || active === "UMRAH_HOTEL")
              ? <div lang="en" dir="ltr"><StaySearchForm key={active} umrah={active === "UMRAH_HOTEL"} initialCity={active === "UMRAH_HOTEL" ? "Makkah" : "Dubai"} initialCc={active === "UMRAH_HOTEL" ? "SA" : "AE"} /></div>
              : <EnquiryForm key={active} initial={active} compact />}
        </div>
      </section>
    </>
  );
}
