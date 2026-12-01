# BILADI BOOKING — go-live checklist

What was done when the ZamraBooking codebase was copied, and what is still needed
before biladibookings.com can take real bookings.

## Done in this copy

- All Zamra / ZamraBooking names, package scopes (`@biladibooking/*`), resource names
  (`biladi-db`, `biladi-api`, `biladi-web`, …), domains (`*.biladibookings.com`) and
  sender names renamed to BILADI BOOKING / BILADI LINKS Company.
- New logo (`brand/`) and app icons, favicon, PWA manifest.
- Brand colours: navy `#101D35`, gold `#D5AD57` across web, admin, portal, emails and DB seed.
- Business details (`apps/web/app/lib/business.ts`): BILADI LINKS Company, Riyadh,
  info@biladilinks.com, WhatsApp +966 57 934 0556, Google Maps office link, footer legal
  statement, Saudi governing law in the Terms.
- Saudi defaults: +966 first in the sign-in country list, Saudi mobile formats accepted
  (05…, 5…, 9665…), SA as default passenger nationality, Saudi popular routes.
- Zamra's Cloudflare account ID, D1 database ID and KV namespace IDs removed
  (`REPLACE_WITH_…` placeholders) so the new client never writes into Zamra's data.

## Must be done before launch

### Infrastructure (BILADI LINKS Company accounts)
- [ ] Cloudflare account; add `biladibookings.com` zone; enable SSL (Full strict), WAF, bot protection.
- [ ] `wrangler d1 create biladi-db`, 3 KV namespaces, R2 buckets `biladi-documents` and `biladi-public`,
      queues `biladi-bookings` and `biladi-notifications`; paste IDs into `apps/api/wrangler.toml`.
- [ ] Run migrations: `pnpm db:migrate`.
- [ ] GitHub secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` for the deploy workflows.
- [ ] Worker secrets (JWT secret, supplier keys, payment keys, WhatsApp token) — see `.env.example`.
- [ ] Gateway VM (fixed outbound IP) for suppliers that whitelist IPs.

### Business data
- [ ] Commercial Registration number and VAT number in `apps/web/app/lib/business.ts` (`crNumber`, `vatNumber`).
- [ ] Full office address lines (currently "Riyadh, Kingdom of Saudi Arabia").
- [ ] Review Terms, Privacy (align with Saudi PDPL) and Refund policy text with legal counsel.
- [ ] Confirm office hours.

### Product gaps vs. the BILADI brief (the platform was built for an India–Gulf market)
- [ ] **Currency**: pricing core, markup and wallet are INR-based (supplier fares arrive in INR).
      SAR display is supported; SAR as the *charging/base* currency needs the work in proposal phase 1.
- [ ] **Payments**: current gateways are PhonePe (India) and Nomod. Saudi launch needs a SAMA-licensed
      gateway with Mada, Visa/Mastercard and Apple Pay (e.g. HyperPay, Moyasar, Tap, PayTabs).
- [ ] **ZATCA** Phase 2 e-invoicing (simplified tax invoices with QR, 15% VAT).
- [ ] **Arabic + RTL**: the UI is English-only today.
- [ ] **Suppliers**: current contracts (TripJack, Akbar, Riya) are India-based. BILADI needs its own
      supplier accounts; Saudi/GCC suppliers and Umrah hotel inventory are new adapters.
- [ ] Transfers, car rental, holiday packages, visa assistance modules (new).
- [ ] AI CRM integration with the BILADI LINKS AI CRM (webhooks + API keys exist; mapping is new).

### Known issues inherited from the source code
- 4 tests in `apps/api/test/booking-confirmation.test.ts` fail on the original ZamraBooking `main`
  as well; they are not caused by the rebrand. Fix before relying on that flow.
