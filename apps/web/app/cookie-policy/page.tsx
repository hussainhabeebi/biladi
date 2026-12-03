import type { Metadata } from "next";
import { ContactLines, LegalPage } from "../components/LegalPage";
import { CookieSettingsLink } from "../components/TrackEvent";
import { BUSINESS } from "../lib/business";
import styles from "../components/legal.module.css";

export const metadata: Metadata = {
  title: "Cookie Policy | BILADI BOOKING",
  description: "Which cookies and browser storage BILADI BOOKING uses, why, for how long, and how to change your choices.",
};

// Keep this list in step with the code: middleware.ts, lib/login-gate.ts, lib/visitor.ts,
// lib/currency-pref.ts, lib/i18n.ts and lib/tracking.ts / components/Tracking.tsx.
const essential: [string, string, string][] = [
  ["biladi_token", "Keeps you signed in to your account.", "1 day, or until you sign out"],
  ["zb_entry", "Remembers that you already entered the site with your name and mobile number (when sign-in first is switched on).", "Up to 30 days"],
  ["fp_cur", "Remembers the currency you chose for prices.", "12 months"],
  ["biladi_lang", "Remembers whether you chose English or Arabic.", "12 months"],
  ["sid", "A random session id that groups your searches together in our own statistics.", "30 days"],
];
const analytics: [string, string, string][] = [
  ["zb_vid", "A random id for this browser, used to count searches and visits. It is not linked to your name, email or phone, and we store only a scrambled (hashed) form of it. Not set if your browser sends Global Privacy Control or Do Not Track.", "12 months"],
  ["zb_vd", "Records the day of your last visit, so a visit is counted once per day.", "48 hours"],
];

function CookieTable({ rows }: { rows: [string, string, string][] }) {
  return (
    <div className={styles.tableWrap}><table>
      <thead><tr><th>Name</th><th>What it does</th><th>How long</th></tr></thead>
      <tbody>{rows.map(([n, what, how]) => <tr key={n}><td><code>{n}</code></td><td>{what}</td><td>{how}</td></tr>)}</tbody>
    </table></div>
  );
}

export default function CookiePolicyPage() {
  return (
    <LegalPage
      current="/cookie-policy"
      title="Cookie Policy"
      intro={<p>This policy explains how <b>{BUSINESS.legalName}</b> (&quot;{BUSINESS.brand}&quot;, &quot;we&quot;) uses cookies and similar browser storage on {BUSINESS.website.replace("https://", "")}. Cookies are small text files a website saves in your browser. Read it together with our <a href="/privacy">Privacy Policy</a>.</p>}
      sections={[
        { id: "essential", title: "Cookies the website needs", body: <>
          <p>These keep the website working — signing in, your currency and language, and your booking steps. They cannot be switched off from the website, but you can delete them in your browser (some features will then stop working).</p>
          <CookieTable rows={essential} />
        </> },
        { id: "analytics", title: "Our own visit and search statistics", body: <>
          <p>We count searches and visits to understand which routes and services people look for, so we can improve prices and the website. This uses no outside company.</p>
          <CookieTable rows={analytics} />
        </> },
        { id: "consent", title: "Analytics and advertising cookies (only with your consent)", body: <>
          <p>If you agree in the cookie banner, we may load Google Analytics / Google Tag Manager, Google Ads and the Meta (Facebook / Instagram) pixel to measure our advertising and show relevant ads. These companies set their own cookies (for example <code>_ga</code>, <code>_gcl_au</code> and <code>_fbp</code>) under their own privacy policies.</p>
          <p>Until you agree, these tools are not loaded, or run with storage denied (Google Consent Mode). You can change your choice at any time: <CookieSettingsLink label="open cookie settings" />.</p>
        </> },
        { id: "storage", title: "Other browser storage", body: <ul>
          <li>Your recent flight searches, so you can search again quickly.</li>
          <li>Your cookie choices, so we don&apos;t ask on every page.</li>
          <li>A referral code from a friend&apos;s link, until you sign in.</li>
          <li>The contact details you entered for a fare alert, so you don&apos;t type them twice.</li>
        </ul> },
        { id: "control", title: "How to control cookies", body: <p>Use the <b>Cookie settings</b> link at the bottom of every page, or your browser settings to block or delete cookies. Blocking the cookies the website needs may stop sign-in and booking from working.</p> },
        { id: "contact", title: "Contact", body: <ContactLines /> },
      ]}
    />
  );
}
