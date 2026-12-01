import { BUSINESS } from "../lib/business";
import { LEGAL_LINKS } from "./LegalPage";
import { CookieSettingsLink } from "./TrackEvent";
import { HOTELS_ENABLED } from "../lib/features";
import { getT } from "../lib/i18n-server";
import { dirOf, type Key } from "../lib/i18n";

const PORTAL_URL = (process.env.NEXT_PUBLIC_PORTAL_URL ?? "https://portal.biladibookings.com").replace(/\/+$/, "");
const quickLinks: [Key, string][] = [
  ["foot.home", "/"], ["foot.flights", "/#flight-search"], ["foot.manage", "/trips/find"],
  ["foot.trips", "/trips"], ["foot.agents", `${PORTAL_URL}/login`], ["foot.contactLink", "/contact"],
];
const services: [Key, string][] = [
  ["foot.flightBooking", "/#flight-search"], ...(HOTELS_ENABLED ? [["foot.hotels", "/hotels"] as [Key, string]] : []),
  ["foot.umrah", "/services?type=UMRAH_HOTEL#enquiry"], ["foot.transfers", "/services?type=TRANSFER#enquiry"],
  ["foot.holidays", "/services?type=HOLIDAY#enquiry"], ["foot.assistance", "/travel-check"],
  ["foot.account", "/account"], ["foot.register", `${PORTAL_URL}/register`],
];

export default async function SiteFooter() {
  const { lang, t } = await getT();
  const ar = lang === "ar";
  const arrow = <span className="rtl-flip" aria-hidden="true">↗</span>;
  return (
    <footer className="site-footer biladi-footer" lang={lang} dir={dirOf(lang)}>
      <div className="site-footer-inner">
        <div className="footer-horizon" aria-hidden="true"><span /><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="m22 2-7 20-4-9-9-4 20-7Z" /><path d="m22 2-11 11" /></svg><span /></div>
        <div className="footer-five-columns">
          <section className="footer-brand" aria-label={BUSINESS.legalName}>
            <a href="/" className="footer-logo-link"><img src="/logo.png" alt={BUSINESS.legalName} width="44" height="44" /><span>BILADI BOOKING<small>{t("brand.tagline")}</small></span></a>
            <p>{t("foot.blurb")}</p>
            <a href={BUSINESS.whatsappHref} className="footer-social" aria-label={t("wa.aria")}><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M20 11.5a8.5 8.5 0 0 1-12.7 7.4L3 20l1.1-4.3A8.5 8.5 0 1 1 20 11.5Z" /><path d="M8 7c0 5 3 8 8 8l1-2-3-1-1 1-3-3 1-1-1-2H8Z" /></svg></a>
          </section>
          <nav className="footer-column" aria-label={t("foot.quick")}><h2>{t("foot.quick")}</h2><ul>{quickLinks.map(([key, href]) => <li key={key}><a href={href}>{t(key)}</a></li>)}</ul></nav>
          <nav className="footer-column" aria-label={t("foot.services")}><h2>{t("foot.services")}</h2><ul>{services.map(([key, href]) => <li key={key}><a href={href}>{t(key)}</a></li>)}</ul></nav>
          <section className="footer-column" aria-labelledby="footer-contact-title"><h2 id="footer-contact-title">{t("foot.contact")}</h2><address className="footer-contact"><a href={BUSINESS.phoneHref} dir="ltr">{BUSINESS.phone}</a><a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a><span>{ar ? BUSINESS.legalNameAr : BUSINESS.legalName}</span>{BUSINESS.address.length > 0 && <span>{ar ? t("addr.lines") : BUSINESS.address.join(", ")}</span>}</address></section>
          <section className="footer-column footer-connect" aria-labelledby="footer-connect-title"><h2 id="footer-connect-title">{t("foot.connect")}</h2><p>{t("foot.connectText")}</p><a className="footer-contact-cta" href={BUSINESS.whatsappHref}>{t("foot.chat")} {arrow}</a><a className="footer-email-link" href={`mailto:${BUSINESS.email}`}>{t("foot.email")} {arrow}</a></section>
        </div>
        <nav className="footer-legal" aria-label={t("foot.legalAria")}>{LEGAL_LINKS.map((link) => <a key={link.href} href={link.href}>{t(`legal.${link.href}` as Key)}</a>)}<CookieSettingsLink label={t("foot.cookies")} /></nav>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} {ar ? BUSINESS.legalNameAr : BUSINESS.legalName}. {t("foot.rights")} {ar ? t("foot.legal") : BUSINESS.legalStatement}</span><span className="footer-bottom-note">{t("foot.fares")}</span><span className="footer-credits"><span>{t("foot.builtBy")} <a href="https://aiingo.com" target="_blank" rel="noopener">aiingo.com</a></span><span aria-hidden="true">·</span><span>{t("foot.poweredBy")} <a href="https://leadvyne.com" target="_blank" rel="noopener">leadvyne.com</a></span></span></div>
      </div>
    </footer>
  );
}
