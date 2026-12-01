import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./site-shell.css";
import SiteNav from "./components/SiteNav";
import SiteFooter from "./components/SiteFooter";
import Tracking from "./components/Tracking";
import ReferralCapture from "./components/ReferralCapture";
import WhatsAppButton from "./components/WhatsAppButton";

export const metadata: Metadata = {
  title: "BILADI BOOKING",
  description: "Book flights and get quotes for hotels, Umrah stays in Makkah and Madinah, transfers, car rental, holidays, visas and travel insurance — BILADI BOOKING, Riyadh, Saudi Arabia.",
  manifest: "/manifest.json",
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/icon.png", type: "image/png", sizes: "512x512" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "BILADI BOOKING" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#101D35",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://images.unsplash.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <header className="site-header biladi-header">
          <a href="/" className="site-logo-link">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="BILADI LINKS Company" height={34} className="site-logo" />
            <span className="site-brand-name">BILADI BOOKING<small className="site-brand-tagline">Your Journey. Our Commitment.</small></span>
          </a>
          <SiteNav />
        </header>
        {children}
        <SiteFooter />
        <Tracking />
        <ReferralCapture />
        <WhatsAppButton />
      </body>
    </html>
  );
}
