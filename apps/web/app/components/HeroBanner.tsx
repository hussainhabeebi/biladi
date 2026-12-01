export default function HeroBanner({ banners: _banners }: { banners: unknown[] }) {
  return (
    <section className="biladi-hero client-sunset-hero" aria-labelledby="home-heading">
      <img className="client-hero-photo" src="/hero/biladi-client-aircraft.webp" alt="Passenger aircraft above golden clouds" width="2048" height="682" fetchPriority="high" />
      <div className="biladi-hero-copy">
        <p className="section-kicker">BILADI BOOKING · RIYADH, SAUDI ARABIA</p>
        <h1 id="home-heading">Your Next Journey<br />Starts Here</h1>
        <p>Flights, Umrah stays, transfers and holidays —<br />planned and booked with a team in Riyadh you can talk to.</p>
        <div className="client-hero-actions">
          <a className="client-hero-link" href="#flight-search">Find your flight <span aria-hidden="true">↗</span></a>
          <a className="client-hero-link client-hero-link-alt" href="/services?type=UMRAH_HOTEL#enquiry">Plan your Umrah stay <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </section>
  );
}
