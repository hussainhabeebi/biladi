# BILADI BOOKING

**Your Journey. Our Commitment.**

BILADI BOOKING ([www.biladibookings.com](https://www.biladibookings.com)) is the online
booking platform of **BILADI LINKS Company**, Riyadh, Saudi Arabia.

> BILADI BOOKING is a digital booking brand owned and operated by BILADI LINKS Company, Saudi Arabia.

This repository started as a copy of the ZamraBooking platform codebase and has been
rebranded for BILADI BOOKING. See [`docs/biladi-booking-proposal.md`](docs/biladi-booking-proposal.md)
for the development proposal, and [`docs/biladi-go-live-checklist.md`](docs/biladi-go-live-checklist.md)
for what must be set up before launch.

## Monorepo layout (pnpm + Turborepo)

| Path | What it is | Runs on |
|---|---|---|
| `apps/web` | Customer website (Next.js 15) — search, booking, My Trips, account | Cloudflare Workers (OpenNext) |
| `apps/admin` | Admin dashboard — bookings, suppliers, markup, payments, staff, reports | Cloudflare Workers (OpenNext) |
| `apps/portal` | B2B agent portal — agencies book on the platform | Cloudflare Workers (OpenNext) |
| `apps/api` | API (Hono) — search, booking engine, payments, notifications, CRM hooks | Cloudflare Workers + D1 + KV + R2 + Queues |
| `apps/akbar-gateway`, `apps/tripjack-gateway` | Fixed-IP gateways for suppliers that whitelist IPs | Docker (Coolify / any VM) |
| `packages/db` | Drizzle schema + D1 migrations | — |
| `packages/suppliers` | Modular supplier adapters (TripJack, Akbar, Riya, Duffel, …) behind one router | — |
| `packages/config`, `packages/types`, `packages/ui` | Shared constants, types, brand theme | — |
| `brand/` | BILADI BOOKING logo (SVG + PNG) | — |

## Brand

- Primary: Dark Navy `#101D35` · Accent: Gold `#D5AD57` · Secondary: White / light grey
- Logo: `brand/logo-mark.svg` (app icon) and `brand/logo-horizontal.svg` (wordmark + tagline)
- Theme tokens: `packages/ui/src/theme.ts`, `apps/web/app/globals.css`

## Development

```bash
pnpm install
pnpm dev                # all apps
pnpm typecheck
node --import ./packages/db/node_modules/tsx/dist/loader.mjs --test apps/api/test/*.test.ts
```

Copy `.env.example` to `.env` for local values. Cloudflare resource IDs in
`apps/api/wrangler.toml` are placeholders (`REPLACE_WITH_…`) — create BILADI's own
D1 database, KV namespaces, R2 buckets and queues in the BILADI LINKS Company Cloudflare
account and paste the IDs before the first deploy.

## Contact

BILADI LINKS Company · Riyadh, Saudi Arabia · info@biladilinks.com · WhatsApp +966 57 934 0556
