"use client";
// Flights via LiteAPI — results, checkout (passengers + LiteAPI payment form) and booking pages.
// Flow: /air/results → Select → /air/checkout (price check, passengers, pay) → /air/booking/<AF-…>?key=…

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  airApi, cabinLabel, dateOf, dayShift, dur, loadSelection, money, saveSelection, searchBody, stopsLabel, timeOf, travellers,
  type AirJourney, type AirLeg, type AirOffer, type AirQuery, type AirSelection, type AirTerms, type AirBaggage,
} from "../lib/air";
import { BUSINESS } from "../lib/business";

const SANDBOX_NOTE = "Test mode: no real ticket is issued and no money is taken. Pay with the test card 4242 4242 4242 4242, any future date and any 3 digits.";

// ── Shared pieces ────────────────────────────────────────────────────────────

function LegRow({ leg, label }: { leg: AirLeg; label?: string }) {
  const first = leg.segments[0];
  const airlines = [...new Set(leg.segments.map((s) => s.carrierName))].join(" + ");
  const shift = dayShift(leg.departure, leg.arrival);
  const via = leg.segments.slice(0, -1).map((s) => s.destination).join(", ");
  return (
    <div className="air-leg">
      <div className="air-airline">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {first?.logo ? <img src={first.logo} alt="" width={32} height={32} loading="lazy" /> : <span className="air-logo-fallback">{first?.carrierCode}</span>}
        <div><b>{airlines}</b><small>{label ? `${label} · ` : ""}{leg.segments.map((s) => s.flightNumber).join(", ")}</small></div>
      </div>
      <div className="air-times">
        <div><b>{timeOf(leg.departure)}</b><small>{leg.origin} · {dateOf(leg.departure)}</small></div>
        <div className="air-line"><small>{dur(leg.durationMin)}</small><span /><small className={leg.stops ? "air-stops" : "air-direct"}>{stopsLabel(leg.stops)}{via ? ` · ${via}` : ""}</small></div>
        <div><b>{timeOf(leg.arrival)}{shift > 0 && <sup>+{shift}</sup>}</b><small>{leg.destination}</small></div>
      </div>
    </div>
  );
}

function FareFacts({ baggage, terms, fareFamily }: { baggage: AirBaggage; terms: AirTerms; fareFamily?: string }) {
  return (
    <div className="stay-card-tags">
      {fareFamily && <span className="stay-tag">{fareFamily}</span>}
      <span className="stay-tag">{baggage.cabin ? `Cabin: ${baggage.cabin}` : "No cabin bag info"}</span>
      <span className={`stay-tag ${baggage.checked ? "stay-tag-ok" : "stay-tag-warn"}`}>{baggage.checked ? `Checked: ${baggage.checked}` : "No checked bag"}</span>
      {terms.refundable !== null && <span className={`stay-tag ${terms.refundable ? "stay-tag-ok" : "stay-tag-warn"}`}>{terms.refundable ? "Refundable" : "Non-refundable"}</span>}
      {terms.changeable !== null && <span className="stay-tag">{terms.changeable ? `Changes allowed${terms.changeFee ? ` (fee ${terms.changeFee})` : ""}` : "No changes"}</span>}
    </div>
  );
}

const legLabel = (q: AirQuery, i: number) => (q.tripType === "ROUNDTRIP" ? (i === 0 ? "Outbound" : "Return") : q.tripType === "MULTICITY" ? `Flight ${i + 1}` : "");

function Summary({ q }: { q: AirQuery }) {
  const route = q.tripType === "MULTICITY" ? q.legs.map((l) => l.origin).concat(q.legs[q.legs.length - 1].destination).join(" → ")
    : `${q.legs[0].origin} ${q.tripType === "ROUNDTRIP" ? "⇄" : "→"} ${q.legs[0].destination}`;
  return (
    <div className="stay-head">
      <div>
        <h1>{route}</h1>
        <p className="stay-summary">{q.legs.map((l) => dateOf(l.date)).join(" – ")} · {travellers(q)} · {cabinLabel(q.cabinClass)}</p>
      </div>
      <a className="stay-link" href="/#flight-search">Change search</a>
    </div>
  );
}

// ── Results ──────────────────────────────────────────────────────────────────

type Sort = "price" | "duration" | "departure";

// embedded: shown under the round-trip / multi-city results (/search/journey) as an extra
// section; it shows nothing while LiteAPI flights are off, fail or find no flights.
export function AirResults({ q, embedded = false }: { q: AirQuery; embedded?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<{ loading: boolean; error: string; journeys: AirJourney[]; sandbox: boolean; checkoutAllowed: boolean; currency: string }>({ loading: true, error: "", journeys: [], sandbox: false, checkoutAllowed: false, currency: "SAR" });
  const [sort, setSort] = useState<Sort>("price");
  const [directOnly, setDirectOnly] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: "" }));
    airApi<{ journeys: AirJourney[]; sandbox: boolean; checkoutAllowed: boolean; currency: string }>("/search", searchBody(q))
      .then((r) => alive && setState({ loading: false, error: "", journeys: Array.isArray(r?.journeys) ? r.journeys : [], sandbox: !!r?.sandbox, checkoutAllowed: !!r?.checkoutAllowed, currency: r?.currency || "SAR" }))
      .catch((e) => alive && setState((s) => ({ ...s, loading: false, error: e.message })));
    return () => { alive = false; };
  }, [q]);

  const list = useMemo(() => {
    const rows = state.journeys.filter((j) => !directOnly || j.legs.every((l) => l.stops === 0));
    const key = (j: AirJourney) => (sort === "price" ? j.offers[0].price.total : sort === "duration" ? (j.durationMin ?? j.legs.reduce((t, l) => t + (l.durationMin ?? 0), 0)) : Date.parse(`${j.legs[0].departure.slice(0, 19)}Z`));
    return [...rows].sort((a, b) => key(a) - key(b));
  }, [state.journeys, sort, directOnly]);

  function select(j: AirJourney, offer: AirOffer) {
    const { offers: _o, ...journey } = j;
    saveSelection({ q, offer, journey } satisfies AirSelection);
    router.push("/air/checkout");
  }

  if (embedded && (state.error || (!state.loading && !state.journeys.length))) return null;

  return (
    <div className={embedded ? "air-embedded" : "stay-shell"}>
      {embedded ? <h2 className="air-embedded-title">More fares{state.journeys.length ? ` (${list.length})` : ""}{state.sandbox && <span className="supplier-test-tag supplier-liteapi" title="Shown only in test mode">LiteAPI</span>}</h2> : <Summary q={q} />}
      {state.sandbox && <p className="stay-sandbox">{SANDBOX_NOTE}</p>}
      {state.loading ? <div className="stay-msg" role="status">{embedded ? "Looking for more fares…" : "Searching airlines for the best fares…"} this can take up to 30 seconds.</div>
        : state.error ? <div className="stay-msg stay-error" role="alert">{state.error} <a href="/#flight-search">Search again</a></div>
          : !state.journeys.length ? <div className="stay-msg">No flights found for these dates. Please try other dates or airports. <a href="/#flight-search">Search again</a></div>
            : (
              <>
                <div className="stay-toolbar">
                  <span>{list.length} flight{list.length === 1 ? "" : "s"} · prices for {travellers(q)}, taxes included</span>
                  <span className="air-tools">
                    <label className="stay-check"><input type="checkbox" checked={directOnly} onChange={(e) => setDirectOnly(e.target.checked)} /> Non-stop only</label>
                    <label>Sort<select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                      <option value="price">Cheapest</option><option value="duration">Fastest</option><option value="departure">Earliest departure</option>
                    </select></label>
                  </span>
                </div>
                <div className="stay-list">
                  {list.map((j) => {
                    const best = j.offers[0];
                    return (
                      <article key={j.journeyKey + best.offerId} className="air-card">
                        <div className="air-card-legs">{j.legs.map((l, i) => <LegRow key={i} leg={l} label={legLabel(q, i)} />)}
                          <FareFacts baggage={best.baggage} terms={best.terms} fareFamily={best.fareFamily} />
                        </div>
                        <div className="stay-card-price">
                          <b>{money(best.price.total, best.price.currency || state.currency)}</b>
                          <small>{q.adults + q.children + q.infants > 1 && best.price.perAdult ? `${money(best.price.perAdult, best.price.currency)} per adult` : "total, taxes included"}</small>
                          {best.seatsLeft != null && best.seatsLeft <= 5 && <small className="air-stops">{best.seatsLeft} seat{best.seatsLeft > 1 ? "s" : ""} left</small>}
                          <button type="button" className="stay-btn-sm" onClick={() => select(j, best)}>Select</button>
                          {j.offers.length > 1 && <button type="button" className="stay-link" aria-expanded={open === j.journeyKey} onClick={() => setOpen(open === j.journeyKey ? null : j.journeyKey)}>{j.offers.length} fare options</button>}
                        </div>
                        {open === j.journeyKey && (
                          <div className="air-fares">
                            {j.offers.map((o) => (
                              <div key={o.offerId} className="stay-offer">
                                <div><b>{o.fareFamily || "Fare"}</b><FareFacts baggage={o.baggage} terms={o.terms} /></div>
                                <div className="stay-offer-price"><b>{money(o.price.total, o.price.currency)}</b><button type="button" className="stay-btn-sm" onClick={() => select(j, o)}>Select</button></div>
                              </div>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </>
            )}
    </div>
  );
}

// ── Checkout ─────────────────────────────────────────────────────────────────

interface Verified {
  checkId: string; price: number; currency: string; fareFamily: string; legs: AirLeg[]; baggage: AirBaggage; terms: AirTerms;
  requirements: { document: "required" | "optional" | "none"; nationality: "required" | "optional" }; expiration: string | null;
  changes: { priceChanged: boolean; messages: string[] }; sandbox: boolean; checkoutAllowed: boolean;
}
interface Pax { type: "ADULT" | "CHILD" | "INFANT"; firstName: string; lastName: string; gender: "" | "M" | "F"; birthday: string; nationality: string; documentNumber: string; documentExpiry: string; documentIssueCountry: string }
interface PrebookRes { reference: string; accessKey: string; price: number; currency: string; previousPrice: number; priceChanged: boolean; payment: { secretKey: string; environment: "sandbox" | "live" } }

const COUNTRIES: [string, string][] = [["SA", "Saudi Arabia"], ["AE", "United Arab Emirates"], ["KW", "Kuwait"], ["QA", "Qatar"], ["BH", "Bahrain"], ["OM", "Oman"], ["EG", "Egypt"], ["JO", "Jordan"], ["YE", "Yemen"], ["SD", "Sudan"], ["PK", "Pakistan"], ["IN", "India"], ["BD", "Bangladesh"], ["ID", "Indonesia"], ["MY", "Malaysia"], ["PH", "Philippines"], ["TR", "Türkiye"], ["NG", "Nigeria"], ["GB", "United Kingdom"], ["US", "United States"]];
const SCRIPT = "https://payment-wrapper.liteapi.travel/dist/liteAPIPayment.js?v=a1";

function loadPaymentScript(): Promise<void> {
  if ((window as any).LiteAPIPayment) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT; s.async = true;
    s.onload = () => resolve(); s.onerror = () => reject(new Error("The payment form could not be loaded. Please check your connection and try again."));
    document.head.appendChild(s);
  });
}

export function AirCheckout() {
  const [sel, setSel] = useState<AirSelection | null | undefined>(undefined);
  const [v, setV] = useState<Verified | null>(null);
  const [error, setError] = useState("");
  const [pax, setPax] = useState<Pax[]>([]);
  const [contact, setContact] = useState({ firstName: "", lastName: "", email: "", phoneCountryCode: "966", phoneNumber: "" });
  const [busy, setBusy] = useState(false);
  const [pay, setPay] = useState<PrebookRes | null>(null);
  const [payError, setPayError] = useState("");
  const mounted = useRef(false);

  useEffect(() => {
    if (mounted.current) return; mounted.current = true;
    const s = loadSelection();
    setSel(s);
    if (!s) return;
    const mk = (type: Pax["type"]): Pax => ({ type, firstName: "", lastName: "", gender: "", birthday: "", nationality: "SA", documentNumber: "", documentExpiry: "", documentIssueCountry: "SA" });
    setPax([...Array(s.q.adults)].map(() => mk("ADULT")).concat([...Array(s.q.children)].map(() => mk("CHILD")), [...Array(s.q.infants)].map(() => mk("INFANT"))));
    airApi<Verified>("/verify", { ...searchBody(s.q), offerId: s.offer.offerId }).then(setV).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!pay) return;
    let cancelled = false;
    loadPaymentScript().then(() => {
      if (cancelled) return;
      const returnUrl = `${window.location.origin}/air/booking/${pay.reference}?key=${pay.accessKey}&paid=1`;
      const LiteAPIPayment = (window as any).LiteAPIPayment;
      new LiteAPIPayment({ publicKey: pay.payment.environment, secretKey: pay.payment.secretKey, returnUrl, targetElement: "#air-pay", appearance: { theme: "flat" } }).handlePayment();
    }).catch((e) => setPayError(e.message));
    return () => { cancelled = true; };
  }, [pay]);

  const upd = (i: number, patch: Partial<Pax>) => setPax((p) => p.map((x, n) => (n === i ? { ...x, ...patch } : x)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!v || !sel) return;
    setBusy(true); setError("");
    try {
      const docs = v.requirements.document !== "none";
      const res = await airApi<PrebookRes>("/prebook", {
        checkId: v.checkId,
        contact: { ...contact, phoneNumber: contact.phoneNumber.replace(/\D/g, "").replace(/^0+/, ""), phoneCountryCode: contact.phoneCountryCode.replace(/\D/g, "") },
        passengers: pax.map((p) => ({
          type: p.type, firstName: p.firstName.trim(), lastName: p.lastName.trim(), gender: p.gender, birthday: p.birthday, nationality: p.nationality,
          ...(docs && p.documentNumber.trim() ? { documentNumber: p.documentNumber.trim(), documentExpiry: p.documentExpiry, documentIssueCountry: p.documentIssueCountry } : {}),
        })),
      });
      setPay(res);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      setError(err.message);
    } finally { setBusy(false); }
  }

  if (sel === undefined) return <div className="stay-shell"><div className="stay-msg" role="status">Loading…</div></div>;
  if (!sel) return <div className="stay-shell"><div className="stay-msg">Your flight selection has expired. Please <a href="/#flight-search">search again</a>.</div></div>;
  const legs = v?.legs.length ? v.legs : sel.journey.legs;
  const price = pay ? pay.price : v ? v.price : sel.offer.price.total;
  const currency = pay?.currency ?? v?.currency ?? sel.offer.price.currency;
  const docs = v?.requirements.document ?? "optional";
  const lastDate = sel.q.legs[sel.q.legs.length - 1].date;
  const today = new Date().toISOString().slice(0, 10);
  const label = (p: Pax, i: number) => `${p.type === "ADULT" ? "Adult" : p.type === "CHILD" ? "Child (2–11)" : "Infant (under 2)"} ${pax.slice(0, i + 1).filter((x) => x.type === p.type).length}`;

  return (
    <div className="stay-shell stay-checkout">
      <h1>{pay ? "Payment" : "Traveller details"}</h1>
      {(v?.sandbox ?? true) && <p className="stay-sandbox">{SANDBOX_NOTE}</p>}
      <div className="stay-co-grid">
        <div className="stay-co-form">
          {error && <p className="stay-warn stay-error" role="alert">{error} {(String(error).includes("expired")) && <a href="/#flight-search">Search again</a>}</p>}
          {!v && !error && <p role="status">Checking the latest price with the airline…</p>}
          {v && !v.checkoutAllowed && (
            <div className="stay-msg">Online payment for flights is coming soon. To book this flight, please contact us on{" "}
              <a href={`${BUSINESS.whatsappHref}?text=${encodeURIComponent(`I want to book a flight ${sel.q.legs.map((l) => `${l.origin}-${l.destination} ${l.date}`).join(", ")}`)}`} target="_blank" rel="noopener">WhatsApp</a>.</div>
          )}
          {pay ? (
            <>
              {pay.priceChanged && <p className="stay-warn">The airline updated the price from {money(pay.previousPrice, currency)} to <b>{money(pay.price, currency)}</b>. You pay the new price below.</p>}
              <p>Your seats are held. Pay <b>{money(pay.price, currency)}</b> to confirm the booking. Reference <b>{pay.reference}</b>.</p>
              <div id="air-pay" className="air-pay" />
              {payError && <p className="stay-error" role="alert">{payError}</p>}
              <p className="stay-small">The card form is provided by our travel partner LiteAPI (Nuitée) and Stripe. BILADI BOOKING never sees your card number.</p>
            </>
          ) : v && v.checkoutAllowed && (
            <form onSubmit={submit}>
              {v.changes.priceChanged && <p className="stay-warn">The airline updated this fare: it was {money(sel.offer.price.total, sel.offer.price.currency)}, it is now <b>{money(v.price, v.currency)}</b>.</p>}
              <h2 className="stay-h2">Contact</h2>
              <div className="stay-form-grid two">
                <label className="stay-field">First name<input required value={contact.firstName} onChange={(e) => setContact({ ...contact, firstName: e.target.value })} autoComplete="given-name" /></label>
                <label className="stay-field">Last name<input required value={contact.lastName} onChange={(e) => setContact({ ...contact, lastName: e.target.value })} autoComplete="family-name" /></label>
                <label className="stay-field">Email (ticket is sent here)<input required type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} autoComplete="email" /></label>
                <div className="stay-field">Mobile number
                  <div className="air-phone">
                    <label className="sr-only" htmlFor="air-cc">Country code</label>
                    <input id="air-cc" required inputMode="numeric" value={`+${contact.phoneCountryCode}`} onChange={(e) => setContact({ ...contact, phoneCountryCode: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
                    <input required inputMode="tel" aria-label="Mobile number" placeholder="5X XXX XXXX" value={contact.phoneNumber} onChange={(e) => setContact({ ...contact, phoneNumber: e.target.value })} autoComplete="tel-national" />
                  </div>
                </div>
              </div>

              <h2 className="stay-h2">Travellers</h2>
              <p className="stay-small">Enter names in English exactly as in the passport.</p>
              {pax.map((p, i) => (
                <fieldset key={i} className="stay-guest">
                  <legend>{label(p, i)}</legend>
                  <div className="stay-form-grid">
                    <label className="stay-field">First / given name<input required pattern="[A-Za-z][A-Za-z' \-]*" title="Latin letters only, as in the passport" value={p.firstName} onChange={(e) => upd(i, { firstName: e.target.value })} /></label>
                    <label className="stay-field">Last name / surname<input required pattern="[A-Za-z][A-Za-z' \-]*" title="Latin letters only, as in the passport" value={p.lastName} onChange={(e) => upd(i, { lastName: e.target.value })} /></label>
                    <label className="stay-field">Gender<select required value={p.gender} onChange={(e) => upd(i, { gender: e.target.value as Pax["gender"] })}><option value="">Select</option><option value="M">Male</option><option value="F">Female</option></select></label>
                    <label className="stay-field">Date of birth<input required type="date" max={today} value={p.birthday} onChange={(e) => upd(i, { birthday: e.target.value })} /></label>
                    <label className="stay-field">Nationality<select required value={p.nationality} onChange={(e) => upd(i, { nationality: e.target.value })}>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
                  </div>
                  {docs !== "none" && (
                    <div className="stay-form-grid">
                      <label className="stay-field">Passport number{docs === "optional" ? " (optional)" : ""}<input required={docs === "required"} pattern="[A-Za-z0-9]{5,20}" value={p.documentNumber} onChange={(e) => upd(i, { documentNumber: e.target.value.toUpperCase() })} /></label>
                      <label className="stay-field">Passport expiry<input required={docs === "required" || Boolean(p.documentNumber)} type="date" min={lastDate} value={p.documentExpiry} onChange={(e) => upd(i, { documentExpiry: e.target.value })} /></label>
                      <label className="stay-field">Issued by<select value={p.documentIssueCountry} onChange={(e) => upd(i, { documentIssueCountry: e.target.value })}>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
                    </div>
                  )}
                </fieldset>
              ))}
              <p className="stay-small">By continuing you accept the fare rules shown here and our <a href="/terms" target="_blank">terms</a>. The next step holds your seats and opens the secure card form.</p>
              <button type="submit" className="stay-btn" disabled={busy}>{busy ? "Holding your seats…" : `Continue to payment · ${money(v.price, v.currency)}`}</button>
            </form>
          )}
        </div>

        <aside className="stay-co-summary" aria-label="Your flight">
          {legs.map((l, i) => <LegRow key={i} leg={l} label={legLabel(sel.q, i)} />)}
          <FareFacts baggage={v?.baggage ?? sel.offer.baggage} terms={v?.terms ?? sel.offer.terms} fareFamily={v?.fareFamily ?? sel.offer.fareFamily} />
          {(v?.terms ?? sel.offer.terms).notes.map((n, i) => <small key={i}>• {n.message}</small>)}
          <p>{travellers(sel.q)} · {cabinLabel(sel.q.cabinClass)}</p>
          <div className="stay-total"><span>Total</span><b>{money(price, currency)}</b></div>
          <small>Taxes and fees included.</small>
        </aside>
      </div>
    </div>
  );
}

// ── Booking (after payment) ─────────────────────────────────────────────────

interface AirBookingView {
  reference: string; sandbox: boolean; status: "PAYMENT_PENDING" | "BOOKING" | "CONFIRMED" | "PENDING_CHECK" | "CANCELLED" | "FAILED";
  liteapiBookingRef: string | null; pnrs: { airline: string; pnr: string }[]; legs: AirLeg[]; fareFamily: string; baggage: AirBaggage; terms: AirTerms;
  pax: { adults: number; children: number; infants: number }; price: number; currency: string;
  contact: { email: string }; passengers: { type: string; firstName: string; lastName: string }[]; error?: string;
}

export function AirBooking({ reference }: { reference: string }) {
  const [b, setB] = useState<AirBookingView | null>(null);
  const [error, setError] = useState("");
  const tries = useRef(0);
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const key = sp.get("key") ?? "";
    const paid = sp.get("paid") === "1" && (!sp.get("redirect_status") || sp.get("redirect_status") === "succeeded");
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    async function load() {
      try {
        let r = await airApi<{ booking: AirBookingView }>(`/bookings/${encodeURIComponent(reference)}?key=${encodeURIComponent(key)}`);
        if (paid && r.booking.status === "PAYMENT_PENDING") {
          r = await airApi<{ booking: AirBookingView }>("/book", { reference, key }).catch((e: any) => { if (e.data?.booking) return { booking: e.data.booking }; throw e; });
        }
        if (!alive) return;
        setB(r.booking);
        // Airline confirmation is asynchronous: check every 15 s for 10 minutes, then the customer can reload.
        if ((r.booking.status === "BOOKING" || r.booking.status === "PENDING_CHECK" || (r.booking.status === "CONFIRMED" && !r.booking.pnrs.length)) && tries.current++ < 40) {
          timer = setTimeout(load, 15_000);
        } else setGaveUp(r.booking.status === "BOOKING" || r.booking.status === "PENDING_CHECK");
      } catch (e: any) { if (alive) setError(e.message); }
    }
    void load();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, [reference]);

  if (error) return <div className="stay-shell"><div className="stay-msg stay-error" role="alert">{error}</div></div>;
  if (!b) return <div className="stay-shell"><div className="stay-msg" role="status">Loading your booking…</div></div>;
  const ok = b.status === "CONFIRMED";
  const waiting = b.status === "BOOKING" || b.status === "PENDING_CHECK";
  const title = ok ? "Your flight is booked" : waiting ? "We're confirming your flight" : b.status === "PAYMENT_PENDING" ? "Payment not completed" : b.status === "CANCELLED" ? "This booking is cancelled" : "We could not confirm this flight";
  return (
    <div className="stay-shell stay-done">
      <div className={`stay-done-mark${ok ? "" : " pending"}`} aria-hidden="true">{ok ? "✓" : waiting ? "…" : "!"}</div>
      <h1>{title}</h1>
      {b.sandbox && <p className="stay-sandbox">Test booking (sandbox): no real ticket was issued and no money was taken.</p>}
      {waiting && !gaveUp && <p role="status">The airline is confirming your seats. This can take a few minutes; this page updates by itself.</p>}
      {waiting && gaveUp && <p role="status">The airline has not confirmed yet. Your payment is safe and our team is checking it. We will email you, or open this page again later. Questions: <a href={BUSINESS.whatsappHref} target="_blank" rel="noopener">WhatsApp</a> with reference {b.reference}.</p>}
      {b.status === "PAYMENT_PENDING" && <p>The payment was not finished, so nothing was booked. Please <a href="/#flight-search">search again</a> or contact us.</p>}
      {b.status === "FAILED" && <p>If your card was charged, the hold is released automatically within a few business days. Please contact us on <a href={BUSINESS.whatsappHref} target="_blank" rel="noopener">WhatsApp</a> with reference {b.reference}.</p>}
      <div className="stay-done-card">
        <span>BILADI reference</span><b>{b.reference}</b>
        {ok && <><span>Airline booking code (PNR)</span><b>{b.pnrs.length ? b.pnrs.map((p) => p.pnr).join(", ") : "Issued shortly — this page updates"}</b></>}
        {b.liteapiBookingRef && <small>Supplier reference: {b.liteapiBookingRef}</small>}
        {b.legs.map((l, i) => <LegRow key={i} leg={l} />)}
        <FareFacts baggage={b.baggage} terms={b.terms} fareFamily={b.fareFamily} />
        <span>Travellers: {b.passengers.map((p) => `${p.firstName} ${p.lastName}`).join(", ")}</span>
        <div className="stay-total"><span>{ok ? "Paid" : "Price"}</span><b>{money(b.price, b.currency)}</b></div>
        {ok && <small>Your e-ticket is emailed to {b.contact.email}. Keep this page link to check your booking.</small>}
      </div>
      <a className="stay-btn" href="/">Back to home</a>
    </div>
  );
}

