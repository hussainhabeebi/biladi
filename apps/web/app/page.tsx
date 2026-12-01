import "./homepage.css";
import HomeHero from "./components/HomeHero";
import PopularRoutes from "./components/PopularRoutes";
import ServiceIcon from "./components/ServiceIcon";
import { HOTELS_ENABLED } from "./lib/features";
import { SERVICES, sTitle, serviceHref } from "./lib/services";
import { BUSINESS } from "./lib/business";
import { getT } from "./lib/i18n-server";
import { dirOf, type Key } from "./lib/i18n";
import type { ReactNode } from "react";

const benefits: { symbol: string; title: Key; text: Key }[] = [
  { symbol: "fare",     title: "home.b1Title", text: "home.b1Text" },
  { symbol: "baggage",  title: "home.b2Title", text: "home.b2Text" },
  { symbol: "passport", title: "home.b3Title", text: "home.b3Text" },
  { symbol: "updates",  title: "home.b4Title", text: "home.b4Text" },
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

const steps: [string, Key, Key][] = [
  ["01", "home.s1Title", "home.s1Text"],
  ["02", "home.s2Title", "home.s2Text"],
  ["03", "home.s3Title", "home.s3Text"],
  ["04", "home.s4Title", "home.s4Text"],
];

export default async function HomePage() {
  const { lang, t } = await getT();
  // In Arabic, "↗" arrows point the other way (rtl-flip in site-shell.css).
  const arrow = <span className="rtl-flip" aria-hidden="true">↗</span>;
  return (
    <main className="home-phase1" lang={lang} dir={dirOf(lang)}>
      <HomeHero />

      {/* Every service from the brief: flights book online, the rest open a quote form. */}
      <section className="home-shell home-services" aria-labelledby="home-services-title">
        <div className="section-kicker">{t("home.servicesKicker")}</div>
        <h2 id="home-services-title" className="home-title">{t("home.servicesTitle")}</h2>
        <div className="home-service-grid">
          {SERVICES.map((s) => (
            <a key={s.key} href={serviceHref(s)} className="home-service">
              <span className="home-service-icon"><ServiceIcon service={s.key} /></span>
              <span className="home-service-name">{sTitle(s, lang)}</span>
              <span className="home-service-tag">{s.href ? t("home.bookOnline") : t("home.freeQuote")}</span>
            </a>
          ))}
        </div>
      </section>

      <div className="trust-bar" aria-label={t("home.trustAria")}>
        <div className="trust-item"><span className="trust-item-icon" aria-hidden="true">▣</span> {t("home.trust1")}</div>
        <div className="trust-item"><span className="trust-item-icon" aria-hidden="true">✓</span> {t("home.trust2")}</div>
        <div className="trust-item"><span className="trust-item-icon" aria-hidden="true">◉</span> {t("home.trust3")}</div>
        <div className="trust-item"><span className="trust-item-icon" aria-hidden="true">↻</span> {t("home.trust4")}</div>
      </div>

      <div className="manage-strip">
        <div>
          <h3>{t("home.bookedTitle")}</h3>
          <p>{t("home.bookedText")}</p>
        </div>
        <div className="manage-strip-actions">
          <a href="/trips/find" className="manage-btn manage-btn-primary">{t("home.manage")}</a>
        </div>
      </div>

      <section className="home-shell popular-routes-section">
        <div className="section-heading-row">
          <div>
            <div className="section-kicker">{t("home.routesKicker")}</div>
            <h2 className="home-title">{t("home.routesTitle")}</h2>
          </div>
        </div>
        <PopularRoutes routes={[]} lang={lang} />
        <a href="#flight-search" className="text-link">{t("home.otherRoute")} <span className="rtl-flip" aria-hidden="true">→</span></a>
      </section>

      <section className="home-shell deal-cards-section">
        <div className="section-kicker">{t("home.planKicker")}</div>
        <h2 className="home-title">{t("home.planTitle")}</h2>
        <div className="biladi-offers">
          <a href="#flight-search" className="biladi-offer"><span className="offer-number">{t("home.offer1Tag")}</span><h3>{t("home.offer1Title")}</h3><p>{t("home.offer1Text")}</p><span className="offer-link">{t("home.offer1Link")} {arrow}</span></a>
          <a href="/services?type=UMRAH_HOTEL#enquiry" className="biladi-offer biladi-offer-gold"><span className="offer-number">{t("home.offer2Tag")}</span><h3>{t("home.offer2Title")}</h3><p>{t("home.offer2Text")}</p><span className="offer-link">{t("home.offer2Link")} {arrow}</span></a>
          {HOTELS_ENABLED && <a href="/hotels" className="biladi-offer biladi-offer-light"><span className="offer-number">{t("home.offer3Tag")}</span><h3>{t("home.offer3Title")}</h3><p>{t("home.offer3Text")}</p><span className="offer-link">{t("home.offer3Link")} {arrow}</span></a>}
        </div>
      </section>

      <section className="home-shell benefits-section">
        <div className="section-kicker">{t("home.benefitsKicker")}</div>
        <h2 className="home-title">{t("home.benefitsTitle")}</h2>
        <div className="benefit-grid">
          {benefits.map((item) => (
            <article className="benefit-card" key={item.symbol}>
              <span className="benefit-icon-desktop"><BenefitSymbol symbol={item.symbol} /></span>
              <h3>{t(item.title)}</h3>
              <p>{t(item.text)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="journey-section">
        <div className="home-shell">
          <div className="section-kicker light">{t("home.stepsKicker")}</div>
          <h2 className="home-title light">{t("home.stepsTitle")}</h2>
          <div className="journey-grid">
            {steps.map(([number, title, text]) => (
              <article className="journey-card" key={number}>
                <span>{lang === "ar" ? number.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]) : number}</span><h3>{t(title)}</h3><p>{t(text)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-shell"><div className="wa-cta"><div><div className="section-kicker light">{t("home.ctaKicker")}</div><h2>{t("home.ctaTitle")}</h2><p>{t("home.ctaText")}</p></div><div className="wa-cta-actions"><a href={`${BUSINESS.whatsappHref}?text=${encodeURIComponent(t("wa.text"))}`} target="_blank" rel="noopener">{t("home.ctaWhatsApp")} {arrow}</a><a href="/services#enquiry" className="wa-cta-alt">{t("home.ctaQuote")} {arrow}</a></div></div></section>
    </main>
  );
}
