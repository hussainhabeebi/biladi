"use client";

// Hotel stays pages (LiteAPI): results → hotel & rooms → checkout → booking.
import { useEffect, useState } from "react";
import { dayLabel, guestsOf, money, nightsOf, stayApi, stayParams, type StayQuery } from "../lib/stays";
import { BUSINESS } from "../lib/business";

interface Cancellation { refundable: boolean; freeUntil: string | null; penalties: { from: string; amount: number; currency: string }[]; remarks: string[] }
interface HotelRow { hotelId: string; name: string; photo: string | null; address: string | null; stars: number | null; rating: number | null; reviewCount: number | null; price: number; currency: string; refundable: boolean; boardName: string }
interface Offer { offerId: string; roomNames: string[]; boardName: string; price: number; currency: string; maxOccupancy: number | null; cancellation: Cancellation; payAtHotel: { description: string; amount: number; currency: string }[] }
interface HotelInfo { hotelId: string; name: string | null; address: string | null; city: string | null; stars: number | null; rating: number | null; reviewCount: number | null; description: string | null; importantInfo: string | null; checkinFrom: string | null; checkoutBy: string | null; photos: string[]; facilities: string[] }
interface Prebook { prebookId: string; price: number; currency: string; roomNames: string[]; boardName: string; cancellation: Cancellation | null; payAtHotel: Offer["payAtHotel"]; changes: { pricePercent: number; cancellation: boolean; board: boolean }; termsAndConditions: string | null; sandbox: boolean; bookingAllowed: boolean }

const stayBody = (q: StayQuery) => ({ checkIn: q.checkIn, checkOut: q.checkOut, rooms: q.rooms });
const Stars = ({ n }: { n: number | null }) => (n ? <span className="stay-stars" aria-label={`${n} star hotel`}>{"★".repeat(Math.round(n))}</span> : null);
const Summary = ({ q }: { q: StayQuery }) => (
  <p className="stay-summary">{dayLabel(q.checkIn)} → {dayLabel(q.checkOut)} · {nightsOf(q.checkIn, q.checkOut)} night{nightsOf(q.checkIn, q.checkOut) > 1 ? "s" : ""} · {q.rooms.length} room{q.rooms.length > 1 ? "s" : ""} · {guestsOf(q.rooms)} guest{guestsOf(q.rooms) > 1 ? "s" : ""}</p>
);
function CancelLine({ c }: { c: Cancellation | null }) {
  if (!c) return null;
  if (!c.refundable) return <span className="stay-tag stay-tag-warn">Non-refundable</span>;
  return <span className="stay-tag stay-tag-ok">Free cancellation{c.freeUntil ? ` until ${c.freeUntil.slice(0, 16)}` : ""}</span>;
}
const SandboxNote = () => <div className="stay-sandbox" role="note">🧪 <b>Test mode:</b> hotel prices and bookings are from the LiteAPI sandbox. No real reservation is made and no money is charged.</div>;

// ── Results ───────────────────────────────────────────────────────────────────
export function StayResults({ q }: { q: StayQuery }) {
  const [state, setState] = useState<{ loading: boolean; error: string; hotels: HotelRow[]; sandbox: boolean; city: string }>({ loading: true, error: "", hotels: [], sandbox: false, city: q.city });
  const [sort, setSort] = useState<"price" | "rating">("price");
  useEffect(() => {
    stayApi<{ hotels: HotelRow[]; sandbox: boolean; city: string }>("/search", { city: q.city, countryCode: q.cc, ...stayBody(q) })
      .then((d) => setState({ loading: false, error: "", hotels: d.hotels, sandbox: d.sandbox, city: d.city }))
      .catch((e) => setState((s) => ({ ...s, loading: false, error: e.message })));
  }, [q]);
  const hotels = [...state.hotels].sort((a, b) => (sort === "price" ? a.price - b.price : (b.rating ?? 0) - (a.rating ?? 0)));
  return (
    <div className="stay-shell">
      <div className="stay-head">
        <div><h1>Hotels in {q.city}</h1><Summary q={q} /></div>
        <a className="stay-link" href={`/stays?${stayParams(q)}`}>Change search</a>
      </div>
      {state.sandbox && <SandboxNote />}
      {state.loading ? <div className="stay-msg" role="status">Searching live hotel prices…</div>
        : state.error ? <div className="stay-msg stay-error" role="alert">{state.error}</div>
        : hotels.length === 0 ? <div className="stay-msg">No hotels are available for these dates. Try other dates, or <a href={BUSINESS.whatsappHref}>ask us on WhatsApp</a>.</div>
        : <>
          <div className="stay-toolbar"><span>{hotels.length} hotels · total price for your stay</span>
            <label>Sort <select value={sort} onChange={(e) => setSort(e.target.value as "price" | "rating")}><option value="price">Lowest price</option><option value="rating">Guest rating</option></select></label>
          </div>
          <div className="stay-list">
            {hotels.map((h) => (
              <a key={h.hotelId} className="stay-card" href={`/stays/hotel/${encodeURIComponent(h.hotelId)}?${stayParams(q)}`}>
                <span className="stay-card-photo">{h.photo ? <img src={h.photo} alt="" loading="lazy" /> : null}</span>
                <span className="stay-card-body">
                  <b>{h.name}</b> <Stars n={h.stars} />
                  {h.address && <small>{h.address}</small>}
                  <span className="stay-card-tags">
                    {h.rating ? <span className="stay-tag">{h.rating.toFixed(1)} rating{h.reviewCount ? ` · ${h.reviewCount} reviews` : ""}</span> : null}
                    {h.boardName && <span className="stay-tag">{h.boardName}</span>}
                    {h.refundable ? <span className="stay-tag stay-tag-ok">Free cancellation</span> : <span className="stay-tag stay-tag-warn">Non-refundable</span>}
                  </span>
                </span>
                <span className="stay-card-price"><small>from</small><b>{money(h.price, h.currency)}</b><small>total, {nightsOf(q.checkIn, q.checkOut)} nights</small><span className="stay-btn-sm">See rooms</span></span>
              </a>
            ))}
          </div>
        </>}
    </div>
  );
}

// ── Hotel & rooms ─────────────────────────────────────────────────────────────
export function StayHotel({ hotelId, q }: { hotelId: string; q: StayQuery }) {
  const [state, setState] = useState<{ loading: boolean; error: string; hotel: HotelInfo | null; offers: Offer[]; sandbox: boolean }>({ loading: true, error: "", hotel: null, offers: [], sandbox: false });
  const [busy, setBusy] = useState("");
  const [pickError, setPickError] = useState("");
  useEffect(() => {
    stayApi<{ hotel: HotelInfo; offers: Offer[]; sandbox: boolean }>("/hotel", { hotelId, ...stayBody(q) })
      .then((d) => setState({ loading: false, error: "", hotel: d.hotel, offers: d.offers, sandbox: d.sandbox }))
      .catch((e) => setState((s) => ({ ...s, loading: false, error: e.message })));
  }, [hotelId, q]);

  async function choose(o: Offer) {
    setBusy(o.offerId); setPickError("");
    try {
      const p = await stayApi<Prebook>("/prebook", { offerId: o.offerId, hotelId, hotelName: state.hotel?.name ?? "", ...stayBody(q) });
      try { sessionStorage.setItem(`stay_prebook_${p.prebookId}`, JSON.stringify({ p, q, hotel: { hotelId, name: state.hotel?.name, address: state.hotel?.address, photo: state.hotel?.photos[0] ?? null } })); } catch {}
      window.location.href = `/stays/checkout?pb=${encodeURIComponent(p.prebookId)}`;
    } catch (e: any) { setPickError(e.message); setBusy(""); }
  }

  const h = state.hotel;
  return (
    <div className="stay-shell">
      <a className="stay-link" href={`/stays/results?${stayParams(q)}`}>← All hotels in {q.city || "this city"}</a>
      {state.sandbox && <SandboxNote />}
      {state.loading ? <div className="stay-msg" role="status">Loading rooms and live prices…</div>
        : state.error ? <div className="stay-msg stay-error" role="alert">{state.error}</div>
        : <>
          <div className="stay-hotel-head">
            <h1>{h?.name ?? "Hotel"} <Stars n={h?.stars ?? null} /></h1>
            {h?.address && <p>{h.address}</p>}
            <Summary q={q} />
          </div>
          {h && h.photos.length > 0 && <div className="stay-gallery">{h.photos.slice(0, 5).map((src, i) => <img key={src} src={src} alt={i === 0 ? `${h.name ?? "Hotel"}` : ""} loading={i ? "lazy" : "eager"} />)}</div>}
          <h2 className="stay-h2">Choose your room</h2>
          {pickError && <div className="stay-msg stay-error" role="alert">{pickError}</div>}
          {state.offers.length === 0 ? <div className="stay-msg">No rooms are available for these dates. Please try other dates.</div> : (
            <div className="stay-offers">
              {state.offers.map((o) => (
                <div className="stay-offer" key={o.offerId}>
                  <div>
                    <b>{o.roomNames.join(" + ")}</b>
                    <span className="stay-card-tags"><span className="stay-tag">{o.boardName || "Room only"}</span><CancelLine c={o.cancellation} /></span>
                    {o.payAtHotel.length > 0 && <small>Pay at the hotel: {o.payAtHotel.map((t) => `${t.description} ${money(t.amount, t.currency)}`).join(", ")}</small>}
                  </div>
                  <div className="stay-offer-price">
                    <b>{money(o.price, o.currency)}</b><small>total</small>
                    <button type="button" className="stay-btn-sm" disabled={!!busy} onClick={() => void choose(o)}>{busy === o.offerId ? "Checking…" : "Select"}</button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {h?.description && <><h2 className="stay-h2">About the hotel</h2><p className="stay-text">{h.description}</p></>}
          {(h?.checkinFrom || h?.checkoutBy) && <p className="stay-text">Check-in from {h?.checkinFrom ?? "—"} · Check-out by {h?.checkoutBy ?? "—"}</p>}
          {h && h.facilities.length > 0 && <ul className="stay-facilities">{h.facilities.map((f) => <li key={f}>{f}</li>)}</ul>}
          {h?.importantInfo && <><h2 className="stay-h2">Good to know</h2><p className="stay-text">{h.importantInfo}</p></>}
        </>}
    </div>
  );
}

// ── Checkout ──────────────────────────────────────────────────────────────────
export function StayCheckout({ prebookId }: { prebookId: string }) {
  const [ctx, setCtx] = useState<{ p: Prebook; q: StayQuery; hotel: { hotelId: string; name?: string; address?: string; photo: string | null } } | null | undefined>(undefined);
  const [holder, setHolder] = useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [guests, setGuests] = useState<{ firstName: string; lastName: string; remarks: string }[]>([]);
  const [same, setSame] = useState(true);
  const [state, setState] = useState<{ sending: boolean; error: string }>({ sending: false, error: "" });
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(`stay_prebook_${prebookId}`);
      const v = raw ? JSON.parse(raw) : null;
      setCtx(v);
      if (v) setGuests(v.q.rooms.map(() => ({ firstName: "", lastName: "", remarks: "" })));
    } catch { setCtx(null); }
  }, [prebookId]);

  if (ctx === undefined) return <div className="stay-shell"><div className="stay-msg">Loading…</div></div>;
  if (!ctx) return <div className="stay-shell"><div className="stay-msg">This room selection has expired. <a href="/stays">Search again</a>.</div></div>;
  const { p, q, hotel } = ctx;
  const changed = p.changes.pricePercent !== 0 || p.changes.cancellation || p.changes.board;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ sending: true, error: "" });
    try {
      const list = guests.map((g, i) => (same && i === 0 ? { firstName: holder.firstName, lastName: holder.lastName, remarks: g.remarks } : g));
      const d = await stayApi<{ reference: string; accessKey: string }>("/book", {
        prebookId: p.prebookId, holder,
        guests: list.map((g) => ({ firstName: g.firstName.trim(), lastName: g.lastName.trim(), ...(g.remarks.trim() ? { remarks: g.remarks.trim() } : {}) })),
      });
      try { sessionStorage.removeItem(`stay_prebook_${prebookId}`); } catch {}
      window.location.href = `/stays/booking/${d.reference}?key=${d.accessKey}`;
    } catch (err: any) { setState({ sending: false, error: err.message }); }
  }

  return (
    <div className="stay-shell stay-checkout">
      {p.sandbox && <SandboxNote />}
      <h1>Complete your booking</h1>
      <div className="stay-co-grid">
        <form onSubmit={submit} className="stay-co-form">
          <h2 className="stay-h2">Main contact</h2>
          <div className="stay-form-grid two">
            <label className="stay-field"><span>First name</span><input required maxLength={60} autoComplete="given-name" value={holder.firstName} onChange={(e) => setHolder({ ...holder, firstName: e.target.value })} /></label>
            <label className="stay-field"><span>Last name</span><input required maxLength={60} autoComplete="family-name" value={holder.lastName} onChange={(e) => setHolder({ ...holder, lastName: e.target.value })} /></label>
            <label className="stay-field"><span>Email</span><input required type="email" maxLength={120} autoComplete="email" value={holder.email} onChange={(e) => setHolder({ ...holder, email: e.target.value })} /></label>
            <label className="stay-field"><span>Mobile number</span><input required type="tel" maxLength={24} autoComplete="tel" placeholder="+966 5x xxx xxxx" value={holder.phone} onChange={(e) => setHolder({ ...holder, phone: e.target.value })} /></label>
          </div>
          <h2 className="stay-h2">Guests (one main guest per room)</h2>
          {guests.map((g, i) => (
            <fieldset key={i} className="stay-guest">
              <legend>Room {i + 1}</legend>
              {i === 0 && <label className="stay-check"><input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} /> Same as main contact</label>}
              {!(i === 0 && same) && <div className="stay-form-grid two">
                <label className="stay-field"><span>First name</span><input required maxLength={60} value={g.firstName} onChange={(e) => setGuests((gs) => gs.map((x, j) => (j === i ? { ...x, firstName: e.target.value } : x)))} /></label>
                <label className="stay-field"><span>Last name</span><input required maxLength={60} value={g.lastName} onChange={(e) => setGuests((gs) => gs.map((x, j) => (j === i ? { ...x, lastName: e.target.value } : x)))} /></label>
              </div>}
              <label className="stay-field"><span>Special request (optional, not guaranteed)</span><input maxLength={300} value={g.remarks} onChange={(e) => setGuests((gs) => gs.map((x, j) => (j === i ? { ...x, remarks: e.target.value } : x)))} /></label>
            </fieldset>
          ))}
          {state.error && <p className="stay-error" role="alert">{state.error}</p>}
          {p.bookingAllowed
            ? <button type="submit" className="stay-btn" disabled={state.sending}>{state.sending ? "Booking… (this can take up to a minute)" : p.sandbox ? "Confirm test booking" : "Confirm booking"}</button>
            : <div className="stay-msg">Online payment for hotels is coming soon. <a href={`${BUSINESS.whatsappHref}?text=${encodeURIComponent(`I'd like to book ${hotel.name ?? "a hotel"}, ${q.checkIn} to ${q.checkOut}`)}`}>Book this hotel with our team on WhatsApp</a>.</div>}
          <p className="stay-small">By booking you agree to our <a href="/terms">Terms</a> and the hotel&apos;s conditions below.</p>
        </form>
        <aside className="stay-co-summary">
          {hotel.photo && <img src={hotel.photo} alt="" />}
          <b>{hotel.name ?? "Hotel"}</b>
          {hotel.address && <small>{hotel.address}</small>}
          <Summary q={q} />
          <p><b>{p.roomNames.join(" + ")}</b><br />{p.boardName || "Room only"}</p>
          <CancelLine c={p.cancellation} />
          {changed && <p className="stay-warn">The hotel updated this offer: {p.changes.pricePercent ? `price changed by ${p.changes.pricePercent}%` : ""}{p.changes.cancellation ? " · cancellation rules changed" : ""}{p.changes.board ? " · meal plan changed" : ""}. Please review before booking.</p>}
          <div className="stay-total"><span>Total</span><b>{money(p.price, p.currency)}</b></div>
          {p.payAtHotel.length > 0 && <small>Plus at the hotel: {p.payAtHotel.map((t) => `${t.description} ${money(t.amount, t.currency)}`).join(", ")}</small>}
          {p.cancellation && p.cancellation.penalties.length > 0 && <small>Cancellation charges: {p.cancellation.penalties.map((x) => `from ${x.from.slice(0, 16)}: ${money(x.amount, x.currency)}`).join("; ")}</small>}
        </aside>
      </div>
      {p.termsAndConditions && <details className="stay-terms"><summary>Hotel terms and conditions</summary><p>{p.termsAndConditions}</p></details>}
    </div>
  );
}

// ── Booking confirmation ──────────────────────────────────────────────────────
export function StayBooking({ reference, accessKey }: { reference: string; accessKey: string }) {
  const [b, setB] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let tries = 0;
    const load = () => stayApi<{ booking: any }>(`/bookings/${reference}?key=${encodeURIComponent(accessKey)}`)
      .then((d) => { setB(d.booking); if (d.booking.status === "PENDING_CHECK" && ++tries < 6) setTimeout(load, 5000); })
      .catch((e) => setError(e.message));
    load();
  }, [reference, accessKey]);
  if (error) return <div className="stay-shell"><div className="stay-msg stay-error">{error}</div></div>;
  if (!b) return <div className="stay-shell"><div className="stay-msg">Loading your booking…</div></div>;
  const ok = b.status === "CONFIRMED";
  return (
    <div className="stay-shell stay-done">
      {b.sandbox && <SandboxNote />}
      <div className={`stay-done-mark${ok ? "" : " pending"}`} aria-hidden="true">{ok ? "✓" : b.status === "FAILED" ? "!" : "…"}</div>
      <h1>{ok ? "Your hotel is booked" : b.status === "PENDING_CHECK" ? "We're confirming your booking" : b.status === "CANCELLED" ? "This booking is cancelled" : "Booking not completed"}</h1>
      <p className="stay-summary">Reference <b>{b.reference}</b>{b.hotelConfirmationCode ? <> · Hotel confirmation <b>{b.hotelConfirmationCode}</b></> : null}</p>
      <div className="stay-done-card">
        <b>{b.hotelName}</b>
        <span>{dayLabel(b.checkin)} → {dayLabel(b.checkout)} · {b.rooms.length} room{b.rooms.length > 1 ? "s" : ""}</span>
        <span>{b.roomNames.join(" + ")} · {b.boardName || "Room only"}</span>
        <span>{b.refundable ? `Free cancellation${b.freeUntil ? ` until ${String(b.freeUntil).slice(0, 16)}` : ""}` : "Non-refundable"}</span>
        <span>Guest: {b.holder.firstName} {b.holder.lastName}</span>
        <span className="stay-total"><span>Total</span><b>{money(b.sellPrice, b.currency)}</b></span>
      </div>
      <p className="stay-small">Save this page link to view your booking later. Questions or changes? <a href={BUSINESS.whatsappHref}>WhatsApp us</a> with your reference.</p>
    </div>
  );
}
