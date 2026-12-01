"use client";

import { useMemo, useState } from "react";
import { API } from "../lib/customer-api";
import { BUSINESS } from "../lib/business";
import { SERVICES, serviceByKey, type ServiceKey } from "../lib/services";
import ServiceIcon from "../components/ServiceIcon";

type Contact = "WHATSAPP" | "CALL" | "EMAIL";
type State = { kind: "idle" } | { kind: "sending" } | { kind: "sent"; reference: string } | { kind: "error"; message: string };

const CONTACT_LABEL: Record<Contact, string> = { WHATSAPP: "WhatsApp", CALL: "Phone call", EMAIL: "Email" };
const today = () => new Date().toISOString().slice(0, 10);

// compact: inside the homepage search card, where the tabs above already choose the service.
export default function EnquiryForm({ initial, compact = false }: { initial: ServiceKey; compact?: boolean }) {
  const [serviceKey, setServiceKey] = useState<ServiceKey>(initial);
  const service = serviceByKey(serviceKey) ?? SERVICES[2];
  const [details, setDetails] = useState<Record<string, Record<string, string>>>({});
  const [contact, setContact] = useState({ name: "", phone: "", email: "", message: "", website: "" });
  const [preferred, setPreferred] = useState<Contact>("WHATSAPP");
  const [state, setState] = useState<State>({ kind: "idle" });

  const answers = details[serviceKey] ?? {};
  const setAnswer = (label: string, value: string) =>
    setDetails((d) => ({ ...d, [serviceKey]: { ...(d[serviceKey] ?? {}), [label]: value } }));

  // The same enquiry as a WhatsApp message: always offered, and the fallback if saving fails.
  const whatsappLink = useMemo(() => {
    const lines = [
      `Hello BILADI BOOKING, I'd like a quote for: ${service.title}`,
      ...service.fields.map((f) => answers[f.label] ? `${f.label}: ${answers[f.label]}` : "").filter(Boolean),
      ...(contact.message.trim() ? [contact.message.trim()] : []),
      ...(contact.name.trim() ? [`Name: ${contact.name.trim()}`] : []),
    ];
    return `${BUSINESS.whatsappHref}?text=${encodeURIComponent(lines.join("\n"))}`;
  }, [service, answers, contact.message, contact.name]);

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
          details: Object.fromEntries(service.fields.map((f) => [f.label, (answers[f.label] ?? "").trim()]).filter(([, v]) => v)),
        }),
      });
      const data = await res.json().catch(() => ({})) as { reference?: string; error?: string };
      if (!res.ok) throw new Error(data.error ?? "We couldn't send your enquiry just now.");
      setState({ kind: "sent", reference: data.reference ?? "" });
    } catch (err) {
      setState({ kind: "error", message: err instanceof Error && err.message !== "Failed to fetch" ? err.message : "We couldn't send your enquiry just now." });
    }
  }

  if (state.kind === "sent") {
    return (
      <div className="enq-done" role="status">
        <span className="enq-done-mark" aria-hidden="true">✓</span>
        <h3>Thank you, {contact.name.trim().split(/\s+/)[0] || "we have your request"}!</h3>
        <p>Your enquiry for <b>{service.title}</b> has been received{state.reference ? <> — reference <b>{state.reference}</b></> : null}.
          Our team will contact you by {preferred === "WHATSAPP" ? "WhatsApp" : CONTACT_LABEL[preferred].toLowerCase()} on {preferred === "EMAIL" && contact.email ? contact.email : contact.phone}, usually within a few working hours.</p>
        <div className="enq-actions">
          <a className="enq-btn enq-btn-wa" href={whatsappLink} target="_blank" rel="noopener">Chat with us on WhatsApp now</a>
          <button type="button" className="enq-btn enq-btn-ghost" onClick={() => { setState({ kind: "idle" }); setContact((c) => ({ ...c, message: "" })); }}>Send another enquiry</button>
        </div>
      </div>
    );
  }

  return (
    <form className={`enq-form${compact ? " enq-compact" : ""}`} onSubmit={submit} noValidate={false}>
      {!compact && <fieldset className="enq-services">
        <legend>What do you need?</legend>
        <div className="enq-service-grid">
          {SERVICES.filter((s) => s.key !== "FLIGHT" || serviceKey === "FLIGHT").map((s) => (
            <label key={s.key} className={`enq-service${s.key === serviceKey ? " is-on" : ""}`}>
              <input type="radio" name="service" value={s.key} checked={s.key === serviceKey} onChange={() => setServiceKey(s.key)} />
              <ServiceIcon service={s.key} size={22} /><span>{s.title}</span>
            </label>
          ))}
        </div>
      </fieldset>}

      <p className="enq-intro">{service.intro}</p>

      <div className="enq-grid">
        {service.fields.map((f) => {
          const id = `enq-${serviceKey}-${f.label.replace(/\W+/g, "-").toLowerCase()}`;
          const value = answers[f.label] ?? "";
          return (
            <label key={f.label} htmlFor={id} className={`enq-field${f.wide ? " enq-wide" : ""}`}>
              <span>{f.label}{f.required && <em aria-hidden="true"> *</em>}</span>
              {f.type === "select" ? (
                <select id={id} value={value} required={f.required} onChange={(e) => setAnswer(f.label, e.target.value)}>
                  <option value="">Select…</option>
                  {f.options!.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : (
                <input id={id} type={f.type} value={value} required={f.required} placeholder={f.placeholder}
                  min={f.type === "date" ? today() : f.min} max={f.max}
                  inputMode={f.type === "number" ? "numeric" : undefined}
                  onChange={(e) => setAnswer(f.label, e.target.value)} />
              )}
            </label>
          );
        })}
        <label htmlFor="enq-message" className="enq-field enq-wide">
          <span>Anything else we should know?</span>
          <textarea id="enq-message" rows={3} maxLength={1500} value={contact.message}
            placeholder="Special requests, preferred hotels, wheelchair assistance…"
            onChange={(e) => setContact((c) => ({ ...c, message: e.target.value }))} />
        </label>
      </div>

      <h3 className="enq-subhead">Your contact details</h3>
      <div className="enq-grid">
        <label htmlFor="enq-name" className="enq-field">
          <span>Full name<em aria-hidden="true"> *</em></span>
          <input id="enq-name" autoComplete="name" required minLength={2} maxLength={80} value={contact.name}
            onChange={(e) => setContact((c) => ({ ...c, name: e.target.value }))} />
        </label>
        <label htmlFor="enq-phone" className="enq-field">
          <span>Mobile number<em aria-hidden="true"> *</em></span>
          <input id="enq-phone" type="tel" autoComplete="tel" required inputMode="tel" placeholder="05x xxx xxxx" maxLength={24}
            pattern="[+0-9 ()\-]{8,24}" value={contact.phone} onChange={(e) => setContact((c) => ({ ...c, phone: e.target.value }))} />
        </label>
        <label htmlFor="enq-email" className="enq-field">
          <span>Email{preferred === "EMAIL" && <em aria-hidden="true"> *</em>}</span>
          <input id="enq-email" type="email" autoComplete="email" maxLength={120} required={preferred === "EMAIL"} value={contact.email}
            onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))} />
        </label>
        <fieldset className="enq-field enq-contact-pref">
          <legend>How should we reach you?</legend>
          <div>
            {(Object.keys(CONTACT_LABEL) as Contact[]).map((k) => (
              <label key={k} className={preferred === k ? "is-on" : ""}>
                <input type="radio" name="preferred" value={k} checked={preferred === k} onChange={() => setPreferred(k)} />{CONTACT_LABEL[k]}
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
          <p>{state.message} You can send the same details on WhatsApp instead — nothing you typed is lost.</p>
          <a className="enq-btn enq-btn-wa" href={whatsappLink} target="_blank" rel="noopener">Send on WhatsApp</a>
        </div>
      )}

      <div className="enq-actions">
        <button type="submit" className="enq-btn enq-btn-primary" disabled={state.kind === "sending"}>
          {state.kind === "sending" ? "Sending…" : "Get my free quote"}
        </button>
        <a className="enq-btn enq-btn-ghost" href={whatsappLink} target="_blank" rel="noopener">Or ask on WhatsApp</a>
      </div>
      <p className="enq-note">No payment needed. We reply with options and prices — you decide. See our <a href="/privacy">Privacy Policy</a>.</p>
    </form>
  );
}
