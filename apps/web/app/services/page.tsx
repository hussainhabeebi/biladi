import type { Metadata } from "next";
import "./services.css";
import EnquiryForm from "./EnquiryForm";
import ServiceIcon from "../components/ServiceIcon";
import { BUSINESS } from "../lib/business";
import { SERVICES, sShort, sTitle, serviceByKey, serviceHref, type ServiceKey } from "../lib/services";
import { getT } from "../lib/i18n-server";
import { dirOf, type Key } from "../lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: t("svc.metaTitle"),
    description: "Umrah hotels in Makkah and Madinah, airport and intercity transfers, car rental with or without a chauffeur, holiday packages, visa assistance and travel insurance — get a free quote from BILADI BOOKING, Riyadh.",
  };
}

const steps: [Key, Key][] = [
  ["svc.step1Title", "svc.step1Text"],
  ["svc.step2Title", "svc.step2Text"],
  ["svc.step3Title", "svc.step3Text"],
];

export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const { lang, t } = await getT();
  const initial: ServiceKey = (serviceByKey(type?.toUpperCase())?.key ?? "UMRAH_HOTEL");
  return (
    <main className="svc-page" lang={lang} dir={dirOf(lang)}>
      <section className="svc-hero">
        <p className="svc-kicker">{t("svc.kicker")}</p>
        <h1>{t("svc.title")}</h1>
        <p>{t("svc.sub")}</p>
      </section>

      <section className="svc-shell" aria-labelledby="svc-list-title">
        <h2 id="svc-list-title" className="svc-sr">{t("svc.listTitle")}</h2>
        <div className="svc-cards">
          {SERVICES.map((s) => (
            <a key={s.key} className="svc-card" href={serviceHref(s)}>
              <span className="svc-card-icon"><ServiceIcon service={s.key} /></span>
              <h3>{sTitle(s, lang)}</h3>
              <p>{sShort(s, lang)}</p>
              <span className="svc-card-cta">{s.href ? t("home.bookOnline") : t("home.freeQuote")} <span className="rtl-flip" aria-hidden="true">→</span></span>
            </a>
          ))}
        </div>
      </section>

      <section id="enquiry" className="svc-shell svc-enquiry" aria-labelledby="enquiry-title">
        <div className="svc-enquiry-side">
          <p className="svc-kicker">{t("svc.quoteKicker")}</p>
          <h2 id="enquiry-title">{t("svc.quoteTitle")}</h2>
          <ol className="svc-steps">
            {steps.map(([title, text], i) => <li key={title}><span>{lang === "ar" ? "١٢٣"[i] : i + 1}</span><div><b>{t(title)}</b><p>{t(text)}</p></div></li>)}
          </ol>
          <div className="svc-help">
            <b>{t("svc.talk")}</b>
            <a href={BUSINESS.whatsappHref} target="_blank" rel="noopener">{t("svc.whatsapp")} <span dir="ltr">{BUSINESS.phone}</span></a>
            <a href={BUSINESS.phoneHref}>{t("svc.call")} <span dir="ltr">{BUSINESS.phone}</span></a>
            <small>{t("svc.hours")}</small>
          </div>
        </div>
        <div className="svc-enquiry-form">
          <EnquiryForm initial={initial} />
        </div>
      </section>
    </main>
  );
}
