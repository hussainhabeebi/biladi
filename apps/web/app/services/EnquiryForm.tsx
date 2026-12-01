"use client";

import { useMemo, useState } from "react";
import { API } from "../lib/customer-api";
import { BUSINESS } from "../lib/business";
import { SERVICES, fLabel, fOptionLabel, fPlaceholder, sIntro, sTitle, serviceByKey, type ServiceKey } from "../lib/services";
import ServiceIcon from "../components/ServiceIcon";
import { useT } from "../components/LangProvider";
import { dirOf } from "../lib/i18n";

type Contact = "WHATSAPP" | "CALL" | "EMAIL";
type State = { kind: "idle" } | { kind: "sending" } | { kind: "sent"; reference: string } | { kind: "error"; message: string };

const CONTACT_KEY = { WHATSAPP: "enq.viaWhatsApp", CALL: "enq.viaCall", EMAIL: "enq.viaEmail" } as const;
const today = () => new Date().toISOString().slice(0, 10);

// compact: inside the homepage search card, where the tabs above already choose the service.
// Answers are saved in English (field label + English option) whatever the page language.
export default function EnquiryForm({ initial, compact = false }: { initial: ServiceKey; compact?: boolean }) {
  const { lang, t } = useT();
  const [serviceKey, setServiceKey] = useState<ServiceKey>(initial);
  const service = serviceByKey(serviceKey) ?? SERVICES[2];
  const [details, setDetails] = useState<Record<string, Record<string, string>>>({});
  const [contact, setContact] = useState({ name: "", phone: "", email: "", message: "", website: "" });
  const [preferred, setPreferred] = useState<Contact>("WHATSAPP");
  const [state, setState] = useState<State>({ kind: "idle" });

  const answers = details[serviceKey] ?? {};
  const setAnswer = (label: string, value: string) =>
    setDetails((d) => ({ ...d, [serviceKey]: { ...(d[serviceKey] ?? {}), [label]: value } }));
  // A saved select value shown in the page language.
  const shown = (label: string) => {
    const f = service.fields.find((x) => x.label === label);
    const v = answers[label] ?? "";
    const i = f?.options?.indexOf(v) ?? -1;
    return f && i >= 0 ? fOptionLabel(f, i, lang) : v;
  };

  // The same enquiry as a WhatsApp message (in the visitor's language): always offered, and the
  // fallback if saving fails.
  const whatsappLink = useMemo(() => {
    const lines = [
      t("enq.waHello", { service: sTitle(service, lang) }),
      ...service.fields.map((f) => answers[f.label] ? `${fLabel(f, lang)}: ${shown(f.label)}` : "").filter(Boolean),
      ...(contact.message.trim() ? [contact.message.trim()] : []),
      ...(contact.name.trim() ? [`${t("enq.waName")}: ${contact.name.trim()}`] : []),
    ];
    return `${BUSINESS.whatsappHref}?text=${encodeURIComponent(lines.join("\n"))}`;
  }, [service, answers, contact.message, contact.name, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ kind: "sending" });
    try {
      const res = await fetch(`${API}/api/enquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-tenant-slug": "biladi" },
        body: JSON.stringify({
          service: serviceKey, name: contact.name, phone: contact.phone, email: contact.email.trim(),
          preferredContact: preferred, message: contact.message.trim() || undefined, website: contact.website || undefined,
          details: {
            ...Object.fromEntries(service.fields.map((f) => [f.label, (answers[f.label] ?? "").trim()]).filter(([, v]) => v)),
            ...(lang === "ar" ? { Language: "Arabic" } : {}),
          },
        }),
      });
      const data = await res.json().catch(() => ({})) as { reference?: string; error?: string };
      if (!res.ok) throw new Error(lang === "en" && data.error ? data.error : t("enq.failed"));
      setState({ kind: "sent", reference: data.reference ?? "" });
    } catch (err) {
      setState({ kind: "error", message: err instanceof Error && err.message !== "Failed to fetch" ? err.message : t("enq.failed") });
    }
  }

  const channel = t(CONTACT_KEY[preferred]);

  if (state.kind === "sent") {
    const first = contact.name.trim().split(/\s+/)[0];
    return (
      <div className="enq-done" role="status" lang={lang} dir={dirOf(lang)}>
        <span className="enq-done-mark" aria-hidden="true">✓</span>
        <h3>{first ? `${t("enq.thanks")}${lang === "ar" ? "، " : ", "}${first}!` : `${t("enq.thanksNoName")}!`}</h3>
        <p>{t("enq.received", { service: sTitle(service, lang) })}{state.reference ? <> — {t("enq.reference")} <b dir="ltr">{state.reference}</b></> : null}.{" "}
          {t("enq.willContact", { channel, to: preferred === "EMAIL" && contact.email ? contact.email : contact.phone })}</p>
        <div className="enq-actions">
          <a className="enq-btn enq-btn-wa" href={whatsappLink} target="_blank" rel="noopener">{t("enq.chatNow")}</a>
          <button type="button" className="enq-btn enq-btn-ghost" onClick={() => { setState({ kind: "idle" }); setContact((c) => ({ ...c, message: "" })); }}>{t("enq.another")}</button>
        </div>
      </div>
    );
  }

  return (
    <form className={`enq-form${compact ? " enq-compact" : ""}`} onSubmit={submit} lang={lang} dir={dirOf(lang)}>
      {!compact && <fieldset className="enq-services">
        <legend>{t("enq.whatNeed")}</legend>
        <div className="enq-service-grid">
          {SERVICES.filter((s) => s.key !== "FLIGHT" || serviceKey === "FLIGHT").map((s) => (
            <label key={s.key} className={`enq-service${s.key === serviceKey ? " is-on" : ""}`}>
              <input type="radio" name="service" value={s.key} checked={s.key === serviceKey} onChange={() => setServiceKey(s.key)} />
              <ServiceIcon service={s.key} size={22} /><span>{sTitle(s, lang)}</span>
            </label>
          ))}
        </div>
      </fieldset>}

      <p className="enq-intro">{sIntro(service, lang)}</p>

      <div className="enq-grid">
        {service.fields.map((f) => {
          const id = `enq-${serviceKey}-${f.label.replace(/\W+/g, "-").toLowerCase()}`;
          const value = answers[f.label] ?? "";
          return (
            <label key={f.label} htmlFor={id} className={`enq-field${f.wide ? " enq-wide" : ""}`}>
              <span>{fLabel(f, lang)}{f.required && <em aria-hidden="true"> *</em>}</span>
              {f.type === "select" ? (
                <select id={id} value={value} required={f.required} onChange={(e) => setAnswer(f.label, e.target.value)}>
                  <option value="">{t("enq.select")}</option>
                  {f.options!.map((o, i) => <option key={o} value={o}>{fOptionLabel(f, i, lang)}</option>)}
                </select>
              ) : (
                <input id={id} type={f.type} value={value} required={f.required} placeholder={fPlaceholder(f, lang)}
                  min={f.type === "date" ? today() : f.min} max={f.max}
                  inputMode={f.type === "number" ? "numeric" : undefined}
                  onChange={(e) => setAnswer(f.label, e.target.value)} />
              )}
            </label>
          );
        })}
        <label htmlFor="enq-message" className="enq-field enq-wide">
          <span>{t("enq.anything")}</span>
          <textarea id="enq-message" rows={3} maxLength={1500} value={contact.message}
            placeholder={t("enq.anythingPh")}
            onChange={(e) => setContact((c) => ({ ...c, message: e.target.value }))} />
        </label>
      </div>

      <h3 className="enq-subhead">{t("enq.contactHead")}</h3>
      <div className="enq-grid">
        <label htmlFor="enq-name" className="enq-field">
          <span>{t("enq.name")}<em aria-hidden="true"> *</em></span>
          <input id="enq-name" autoComplete="name" required minLength={2} maxLength={80} value={contact.name}
            onChange={(e) => setContact((c) => ({ ...c, name: e.target.value }))} />
        </label>
        <label htmlFor="enq-phone" className="enq-field">
          <span>{t("enq.mobile")}<em aria-hidden="true"> *</em></span>
          <input id="enq-phone" type="tel" autoComplete="tel" required inputMode="tel" placeholder="05x xxx xxxx" maxLength={24}
            pattern="[+0-9 ()\-]{8,24}" value={contact.phone} onChange={(e) => setContact((c) => ({ ...c, phone: e.target.value }))} />
        </label>
        <label htmlFor="enq-email" className="enq-field">
          <span>{t("enq.email")}{preferred === "EMAIL" && <em aria-hidden="true"> *</em>}</span>
          <input id="enq-email" type="email" autoComplete="email" maxLength={120} required={preferred === "EMAIL"} value={contact.email}
            onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))} />
        </label>
        <fieldset className="enq-field enq-contact-pref">
          <legend>{t("enq.reach")}</legend>
          <div>
            {(Object.keys(CONTACT_KEY) as Contact[]).map((k) => (
              <label key={k} className={preferred === k ? "is-on" : ""}>
                <input type="radio" name="preferred" value={k} checked={preferred === k} onChange={() => setPreferred(k)} />{t(CONTACT_KEY[k])}
              </label>
            ))}
          </div>
        </fieldset>
        {/* Honeypot for bots — hidden from people and screen readers. */}
        <input className="enq-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website"
          value={contact.website} onChange={(e) => setContact((c) => ({ ...c, website: e.target.value }))} />
      </div>

      {state.kind === "error" && (
        <div className="enq-error" role="alert">
          <p>{state.message} {t("enq.failedHelp")}</p>
          <a className="enq-btn enq-btn-wa" href={whatsappLink} target="_blank" rel="noopener">{t("enq.sendWhatsApp")}</a>
        </div>
      )}

      <div className="enq-actions">
        <button type="submit" className="enq-btn enq-btn-primary" disabled={state.kind === "sending"}>
          {state.kind === "sending" ? t("enq.sending") : t("enq.submit")}
        </button>
        <a className="enq-btn enq-btn-ghost" href={whatsappLink} target="_blank" rel="noopener">{t("enq.orWhatsApp")}</a>
      </div>
      <p className="enq-note">{t("enq.note")} <a href="/privacy">{t("enq.privacy")}</a>.</p>
    </form>
  );
}
