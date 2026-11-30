# Deploying the BILADI BOOKING website (`biladi-web`)

## GitHub Actions (default)

`.github/workflows/deploy-web.yml` runs on every push to `main` that changes
`apps/web/**` or `packages/ui/**`: it runs the website tests, builds with
OpenNext and deploys the `biladi-web` Worker.

Required repository secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.

## Manual / Cloudflare Workers Builds

Root directory: repository root.

Build command:

    pnpm install --frozen-lockfile && cd apps/web && pnpm exec opennextjs-cloudflare build --dangerouslyUseUnsupportedNextVersion

Deploy command:

    cd apps/web && pnpm exec wrangler deploy --config wrangler.jsonc --name biladi-web

Build variables: `NEXT_PUBLIC_API_URL=https://api.biladibookings.com`,
`NEXT_PUBLIC_PORTAL_URL=https://portal.biladibookings.com`.

Custom domains (Worker → Settings → Domains & Routes): `biladibookings.com`,
`www.biladibookings.com`.

The website calls `api.biladibookings.com`; search and booking work only once the
API Worker (`apps/api`) is deployed with its D1/KV/R2 resources and secrets.
