"use client";

import { useState } from "react";
import { STAY_CITIES, stayParams, type StayRoom } from "../lib/stays";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => iso(new Date(Date.parse(`${s}T00:00:00Z`) + n * 86_400_000));

// Hotel / Umrah hotel search. Used on the homepage tabs and the /stays pages.
export default function StaySearchForm({ initialCity = "Makkah", initialCc = "SA", umrah = false, initial }: {
  initialCity?: string; initialCc?: string; umrah?: boolean;
  initial?: { checkIn: string; checkOut: string; rooms: StayRoom[] };
}) {
  const today = iso(new Date());
  const [city, setCity] = useState(initialCity);
  const [cc, setCc] = useState(initialCc);
  const [custom, setCustom] = useState(!STAY_CITIES.some((c) => c.city === initialCity));
  const [checkIn, setCheckIn] = useState(initial?.checkIn ?? addDays(today, 14));
  const [checkOut, setCheckOut] = useState(initial?.checkOut ?? addDays(today, 17));
  const [rooms, setRooms] = useState<StayRoom[]>(initial?.rooms ?? [{ adults: 2, childAges: [] }]);
  const [error, setError] = useState("");
  const cities = umrah ? STAY_CITIES.filter((c) => c.city === "Makkah" || c.city === "Madinah") : STAY_CITIES;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!city.trim() || cc.length !== 2) { setError("Please choose a destination."); return; }
    if (!(checkOut > checkIn) || checkIn < today) { setError("Please choose valid check-in and check-out dates."); return; }
    window.location.href = `/stays/results?${stayParams({ city: city.trim(), cc, checkIn, checkOut, rooms })}`;
  }
  const setRoom = (i: number, r: Partial<StayRoom>) => setRooms((rs) => rs.map((x, j) => (j === i ? { ...x, ...r } : x)));

  return (
    <form className="stay-form" onSubmit={submit}>
      {umrah && <p className="stay-form-intro">Stay close to the Haram — live prices for Makkah and Madinah hotels.</p>}
      <div className="stay-form-grid">
        <label className="stay-field stay-dest">
          <span>Destination</span>
          {!custom ? (
            <select value={city} onChange={(e) => {
              if (e.target.value === "__other") { setCustom(true); setCity(""); return; }
              const c = STAY_CITIES.find((x) => x.city === e.target.value)!; setCity(c.city); setCc(c.cc);
            }}>
              {cities.map((c) => <option key={c.city} value={c.city}>{c.label}</option>)}
              {!umrah && <option value="__other">Other city…</option>}
            </select>
          ) : (
            <div className="stay-other">
              <input value={city} placeholder="City name" maxLength={60} onChange={(e) => setCity(e.target.value)} required />
              <input value={cc} placeholder="Country (e.g. AE)" maxLength={2} onChange={(e) => setCc(e.target.value.toUpperCase())} required aria-label="Country code" />
            </div>
          )}
        </label>
        <label className="stay-field"><span>Check-in</span>
          <input type="date" value={checkIn} min={today} onChange={(e) => { setCheckIn(e.target.value); if (checkOut <= e.target.value) setCheckOut(addDays(e.target.value, 1)); }} required />
        </label>
        <label className="stay-field"><span>Check-out</span>
          <input type="date" value={checkOut} min={addDays(checkIn, 1)} onChange={(e) => setCheckOut(e.target.value)} required />
        </label>
      </div>
      <div className="stay-rooms">
        {rooms.map((r, i) => (
          <div className="stay-room" key={i}>
            <b>Room {i + 1}</b>
            <label>Adults
              <select value={r.adults} onChange={(e) => setRoom(i, { adults: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select>
            </label>
            <label>Children
              <select value={r.childAges.length} onChange={(e) => setRoom(i, { childAges: Array.from({ length: Number(e.target.value) }, (_, k) => r.childAges[k] ?? 8) })}>{[0, 1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select>
            </label>
            {r.childAges.map((age, k) => (
              <label key={k}>Age {k + 1}
                <select value={age} onChange={(e) => setRoom(i, { childAges: r.childAges.map((a, m) => (m === k ? Number(e.target.value) : a)) })}>{Array.from({ length: 18 }, (_, n) => <option key={n}>{n}</option>)}</select>
              </label>
            ))}
            {rooms.length > 1 && <button type="button" className="stay-link" onClick={() => setRooms((rs) => rs.filter((_, j) => j !== i))}>Remove</button>}
          </div>
        ))}
        {rooms.length < 5 && <button type="button" className="stay-link" onClick={() => setRooms((rs) => [...rs, { adults: 2, childAges: [] }])}>+ Add room</button>}
      </div>
      {error && <p className="stay-error" role="alert">{error}</p>}
      <button type="submit" className="stay-btn">Search hotels</button>
    </form>
  );
}
