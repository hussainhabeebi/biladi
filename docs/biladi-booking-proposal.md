# BILADI BOOKING — Development Proposal

**Client:** BILADI LINKS Company, Riyadh, Saudi Arabia
**Platform:** BILADI BOOKING — www.biladibookings.com
**Tagline:** Your Journey. Our Commitment.

This proposal answers section 14 of the BILADI BOOKING development brief. It is based on an
existing, production-proven travel booking platform (flights, hotels, insurance, B2B agents,
admin, WhatsApp, payments) that has already been copied into this repository and rebranded.
BILADI therefore starts from working software, not from zero; the plan below covers adapting
it to the Saudi market and adding the services in the brief.

> Figures marked **[set]** are commercial values for the vendor to fill in before sending.

---

## 1. Logo and branding concepts

Delivered in `brand/`:

| File | Use |
|---|---|
| `brand/logo-mark.svg` / `.png` | App icon, favicon, social avatar |
| `brand/logo-horizontal.svg` | Website header, invoices, email header, documents |

**Concept — "The Gateway".** *Biladi* means "my homeland". The mark is a gold Najdi-style
arch — a doorway from the homeland to the world — framing a white **B**, crossed by a dotted
gold flight path, with an eight-point star at the keystone (a nod to Saudi geometric heritage
and a guiding star for the journey).

- Dark Navy `#101D35` — trust, premium, night sky
- Gold `#D5AD57` — hospitality, quality, commitment
- White / light grey `#F8FAFC`, `#E2E8F0` — clean, minimal surfaces
- Type: Inter / Montserrat (Latin), IBM Plex Sans Arabic or Tajawal (Arabic)

Two further directions can be explored on request: a calligraphic Arabic wordmark (بلادي)
paired with the Latin wordmark, and a monogram-only mark for the mobile app.

## 2. Homepage UI/UX design

Structure (desktop, top to bottom):

1. **Header** — logo, Flights · Hotels · Umrah · Transfers · Car rental · Holidays · Visa,
   language switch (EN / ع), currency (SAR), My Trips, Sign in.
2. **Hero + search** — navy hero with gold accents; tabbed search box (Flights, Hotels,
   Umrah hotels, Transfers, Cars, Packages). Flights: one-way / return / multi-city,
   passengers & cabin, direct-only.
3. **Trust bar** — Mada, Visa, Mastercard, Apple Pay; secure payment; 24/7 WhatsApp support.
4. **Umrah stays** — Makkah & Madinah hotels by distance to Haram.
5. **Popular routes** from RUH, JED, DMM with live "from" fares.
6. **Holiday packages** and offers (managed from admin; promotions & coupons).
7. **Why BILADI BOOKING** — local Saudi company, VAT invoices, real support.
8. **Download / WhatsApp** CTA.
9. **Footer** — services, company (link to biladilinks.com), policies, contact, office map,
   legal statement: *"BILADI BOOKING is a digital booking brand owned and operated by BILADI
   LINKS LLC, Saudi Arabia."*

Reference sites (Almosafer, Booking.com, Wego) inform the patterns — tabbed search, filter
panels, sticky price summary — while the visual identity stays BILADI's own.

## 3. Mobile and desktop layouts

- Mobile-first, responsive breakpoints 360 / 768 / 1024 / 1280 px.
- Mobile: bottom-sheet search, sticky "Search" and "Continue to pay" buttons, swipeable
  result filters, one-column checkout, Apple Pay first on iOS.
- Desktop: two-column results (filters left, results right), sticky fare summary in checkout.
- Full mirroring in Arabic (RTL): layout, icons with direction, numbers and dates.
- Installable PWA today; native app later reuses the same API (see section 12).

## 4. Complete page structure

**Public:** Home · Flight search & results · Flight details & fare rules · Hotel search,
results, hotel page · Umrah hotels (Makkah / Madinah) · Transfers · Car rental · Holiday
packages (list, detail, enquiry) · Visa assistance (country pages + application request) ·
Travel insurance · Offers · About · Contact (with office map) · FAQ / Help centre ·
Terms · Privacy · Refund policy · Cookie policy.

**Booking flow:** Traveller details → Extras (baggage, seats, insurance) → Review & price
revalidation → Payment → Confirmation (PNR / voucher, invoice).

**Customer account:** Sign in / register (mobile OTP, email, Google / Apple) · Profile ·
Saved travellers (passport details, encrypted) · Upcoming & past bookings · Booking detail
(download ticket, voucher, ZATCA invoice) · Cancellation & refund requests · Payments
history · Support tickets · Notification preferences (WhatsApp, email).

**Admin:** Dashboard · Bookings · Offline/manual booking entry · Customers · Suppliers &
API credentials · Markup & commission · Promotions & coupons · Payments & refunds ·
Reports (sales, VAT, supplier, commission) · Support · Staff roles & permissions ·
Content (offers, packages, banners) · Settings (VAT, service charge, currencies).

**B2B (optional):** Agent portal for corporate clients and sub-agents.

## 5. Proposed technology stack

| Layer | Technology |
|---|---|
| Frontend (web, admin, portal) | Next.js 15 (React, TypeScript), server rendering for SEO, `next-intl` for EN/AR |
| API | TypeScript, Hono, REST/JSON (API-first; same API serves a future mobile app) |
| Hosting | Cloudflare Workers (edge), Cloudflare CDN, WAF, SSL |
| Database | Cloudflare D1 (SQL) — dedicated BILADI database; option to move to PostgreSQL (Neon / Supabase / AWS RDS me-central) if data-residency requires KSA region |
| Cache / sessions | Cloudflare KV |
| Files (tickets, vouchers, invoices, passports) | Cloudflare R2 (private, signed URLs) |
| Background jobs | Cloudflare Queues + Cron (ticketing, notifications, fare alerts, reconciliation) |
| Supplier gateways | Small Docker services on a fixed-IP VM for suppliers that whitelist IPs |
| Messaging | WhatsApp Cloud API (Meta), transactional email, SMS OTP |
| Analytics | Google Analytics 4 / Tag Manager + first-party search & booking analytics |
| Monorepo / CI | pnpm, Turborepo, GitHub Actions |

## 6. Booking engine architecture

```
Customer / CRM / Mobile app
          │  HTTPS (REST)
          ▼
   ┌───────────────┐   cache   ┌──────┐
   │  BILADI API   │──────────▶│  KV  │
   │ (Cloudflare)  │           └──────┘
   │  search ▸ price ▸ book ▸ ticket ▸ cancel
   └──────┬────────┘
          │ Supplier router (parallel fan-out, timeouts, de-duplication, cheapest-first)
   ┌──────┼───────────────┬───────────────┬────────────────┐
   ▼      ▼               ▼               ▼                ▼
 Flight A Flight B     Hotel A        Umrah hotels     Transfers / Cars
 adapter  adapter      adapter        adapter          adapters
          │
          ▼
   D1 database: bookings, passengers, payments, supplier refs, invoices, audit log
          │
          ▼
   Queues: ticketing, WhatsApp/email, refunds, CRM sync
```

Lifecycle per booking: `SEARCHED → HELD → PAYMENT_PENDING → CONFIRMED → TICKETED`
(or `PAYMENT_FAILED / CANCELLED → REFUND_PENDING → REFUNDED`), with every supplier
request/response logged for audit and dispute handling. Price is **revalidated** with the
supplier before payment and the confirmed price is locked; markup, service charge and VAT
are applied by configurable rules (by supplier, route, airline, channel, customer type).

## 7. Supplier API integration approach

- Every supplier is an **adapter** implementing one interface (`search`, `price`, `book`,
  `ticket`, `cancel`, `status`) in `packages/suppliers`. A new supplier is a new adapter +
  credentials in admin — the portal is not rebuilt.
- Supplier router: per-supplier enable/priority/timeout/retries; results merged and
  de-duplicated; supplier-wise price and availability kept for comparison.
- Supplier booking reference, PNR, ticket numbers and voucher numbers stored per booking.
- Cancellation & refund workflow: fetch supplier penalty → customer confirmation → supplier
  cancel → refund to original payment method → credit note (ZATCA).
- Candidate suppliers for KSA (subject to BILADI's own contracts): GDS/NDC aggregators for
  flights (e.g. Travelport, Sabre, Amadeus via an aggregator, or regional B2B consolidators),
  hotel bed banks (e.g. Hotelbeds, WebBeds, TBO, RateHawk), Umrah hotel wholesalers / Nusuk
  partners, transfer and car rental APIs. Existing adapters (TripJack, Akbar, Riya, Duffel)
  remain available.

## 8. AI CRM integration approach

Workflow from the brief: *enquiry → AI CRM → requirements → supplier search → quotation →
approval → payment → confirmation → ticket/voucher delivery.*

- **Inbound:** BILADI LINKS AI CRM calls the BILADI API with an API key (search, price,
  create quotation, create booking on hold).
- **Quotation:** API returns a quotation with a secure **pay link** (`/checkout/<token>`)
  the CRM sends on WhatsApp.
- **Outbound webhooks** to the CRM: quotation viewed, payment received, booking
  confirmed, ticket issued, cancellation/refund updates — signed with HMAC.
- **WhatsApp:** one WhatsApp Business number; the CRM owns conversations, the booking
  platform sends transactional templates (confirmation, e-ticket PDF, reminders).
- Customers can still book fully online without the CRM.

## 9. Hosting and infrastructure proposal

- All accounts owned by **BILADI LINKS Company** (Cloudflare, GitHub, domain registrar, Meta
  WhatsApp, payment gateway, suppliers). Vendor gets delegated access only.
- Cloudflare: DNS, CDN, SSL, WAF, DDoS, bot protection, rate limiting.
- Separate **staging** and **production** environments.
- Daily automated database backups (D1 Time Travel + nightly export to R2), 30-day retention.
- Monitoring: uptime checks, error alerts, supplier failure alerts, payment reconciliation report.
- Security: passwords hashed, passport data encrypted at rest, role-based admin access,
  audit log, PCI scope kept at the payment gateway (hosted card fields / Apple Pay).
- Compliance: Saudi PDPL privacy notice and consent, ZATCA e-invoicing, SAMA-licensed
  payment gateway.

## 10. Development timeline

| Phase | Scope | Duration |
|---|---|---|
| 0. Setup | Accounts, environments, brand applied, legal pages, content | 1–2 weeks |
| 1. Saudi core | SAR base pricing, Saudi payment gateway (Mada, Visa/MC, Apple Pay), VAT & service charge, ZATCA invoices, Arabic + RTL | 5–7 weeks |
| 2. Flights & hotels live | BILADI's own flight + hotel supplier contracts integrated and certified; Umrah hotel inventory | 4–6 weeks (depends on supplier certification) |
| 3. CRM & WhatsApp | AI CRM API + webhooks, quotation & pay-link, WhatsApp templates | 2–3 weeks |
| 4. More services | Transfers, car rental, holiday packages, visa assistance, insurance | 4–6 weeks |
| 5. Launch | UAT, security review, SEO, analytics, go-live, 30-day hypercare | 2 weeks |

Indicative total: **16–24 weeks**; phases 3 and 4 can overlap with 2.

## 11. Cost breakdown

| Item | Effort | Price (SAR) |
|---|---|---|
| Branding & UI/UX (logo, design system, page designs EN/AR) | 2–3 weeks | **[set]** |
| Platform licence / setup of existing booking engine | — | **[set]** |
| Saudi core (SAR, payments, VAT, ZATCA, Arabic/RTL) | 5–7 weeks | **[set]** |
| Supplier integrations (per supplier) | 1–3 weeks each | **[set]** |
| AI CRM & WhatsApp integration | 2–3 weeks | **[set]** |
| Additional service modules | 4–6 weeks | **[set]** |
| QA, security, launch | 2 weeks | **[set]** |
| **Total** | | **[set]** |

Excluded (paid by BILADI directly): supplier deposits/fees, payment gateway fees, ZATCA
e-invoicing provider (if used), WhatsApp conversation charges, domain renewal.

## 12. Annual hosting and maintenance costs

Third-party running costs (approximate, low-to-moderate traffic; billed to BILADI):

| Service | Approx. cost |
|---|---|
| Cloudflare Workers Paid (API, web, admin, D1, KV, Queues) | ~USD 5/month + usage |
| Cloudflare Pro plan (WAF, image optimisation) — optional | ~USD 20–25/month |
| Cloudflare R2 storage (tickets, invoices) | ~USD 1–5/month |
| Fixed-IP gateway VM | ~USD 10–25/month |
| Domain biladibookings.com | ~USD 15/year |
| WhatsApp Cloud API | per conversation (Meta pricing for KSA) |
| Transactional email / SMS OTP | usage-based |
| Payment gateway | per-transaction fees (Mada / cards / Apple Pay) |

Maintenance & support retainer (vendor): bug fixes, security updates, supplier API
changes, monitoring, backups verification, minor enhancements — **SAR [set] / month**
(or **[set] / year**), with an SLA (e.g. critical issues responded to within 2 hours).

The platform is designed so that a future **mobile app** (iOS/Android, e.g. React Native)
uses the same API with no backend rebuild.

## 13. Source code and intellectual property ownership terms

Proposed terms (to confirm in the contract):

- All **BILADI-specific** work — branding, logo, designs, content, configurations, BILADI's
  data and the BILADI deployment — is owned by **BILADI LINKS Company** on full payment.
- The source code is delivered to a **GitHub repository owned by BILADI LINKS Company**, with
  documentation and deployment instructions, and BILADI may host and modify it independently.
- The underlying booking-engine code that pre-existed this project remains the vendor's
  background IP; BILADI receives a **perpetual, non-exclusive, royalty-free licence** to use
  and modify it for BILADI's own businesses. *(Alternative: full assignment for an agreed fee
  — [set].)*
- All customer and booking data belongs to BILADI LINKS Company and is never used by the vendor
  for other clients.
- Third-party supplier, payment and messaging accounts are opened in BILADI's name.

---

**Contact:** BILADI LINKS Company · Riyadh, Saudi Arabia · info@biladilinks.com ·
WhatsApp +966 57 934 0556 · [Office location](https://maps.app.goo.gl/5YBVj11oz34ZQDME9)
