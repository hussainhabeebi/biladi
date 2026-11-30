export default function HeroBanner({ banners: _banners }: { banners: unknown[] }) {
  return (
    <section className="biladi-hero client-sunset-hero" aria-labelledby="home-heading">
      <img className="client-hero-photo" src="/hero/biladi-client-aircraft.webp" alt="Passenger aircraft above golden clouds" width="2048" height="682" fetchPriority="high" />
      <div className="biladi-hero-copy">
        <p className="section-kicker">BILADI TRAVELS · KERALA &amp; THE GULF</p>
        <h1 id="home-heading">Your Next Journey<br />Starts Here</h1>
        <p>Flying home or discovering somewhere new?<br />Find and compare flights with Biladi.</p>
        <a className="client-hero-link" href="#flight-search">Find your flight <span aria-hidden="true">↗</span></a>
      </div>
    </section>
  );
}
