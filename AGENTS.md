# AGENTS.md

Guidance for AI coding agents working in this repository.

## What this project is

Re&Co is a table-aware coffee-shop ordering app. One SvelteKit project contains:

- the phone-first customer menu, cart, checkout, order tracking and reviews
- a protected staff dashboard for orders, menu management, tables and stamp cards
- the HTTP API both of them use

The menu is clearly labelled **sample data** (`src/lib/data/menu.ts`), not Re&Co's real menu.
Never present invented business details (address, hours, social links, ratings) as real.

Production: <https://re-co-self.vercel.app>
Repository: `dbdg64/re-co` (branch `main`)

## Stack

| Piece | Choice |
| --- | --- |
| UI | Svelte 5 (runes) |
| Framework | SvelteKit 3 |
| Build | Vite 8 |
| Language | TypeScript 6, strict |
| Database | Postgres: embedded PGlite in development, Neon in production |
| Photo storage | Vercel Blob in production, `static/uploads/` in development |
| Deploy | `@sveltejs/adapter-vercel` on Vercel |

## Commands

```bash
npm install
npm run dev      # http://localhost:5173
npm run check    # svelte-kit sync + svelte-check
npm run build    # production build
npm run preview  # preview the build (needs DATABASE_URL)
```

There is no committed test suite. Verify changes with `npm run check`, `npm run build`,
and a real flow in the browser (customer order → admin accept → tracking updates).

## SvelteKit 3 specifics (important)

This project uses SvelteKit 3, which differs from most training data and tutorials:

- There is **no `svelte.config.js`**. Configuration lives in the `sveltekit()` Vite plugin
  in `vite.config.ts` (adapter, preprocess, alias).
- `$lib` was removed. This repo maps `#lib` to `src/lib` via
  `sveltekit({ alias: { '#lib': 'src/lib' } })`. Import with `#lib/...`.
- `$app/environment` is deprecated: import `dev`, `browser`, `building` from `$app/env`.
- `$env/dynamic/private` and `$env/static/*` are deprecated: private variables come from
  `$app/env/private`, public ones from `$app/env/public`.
- Every variable the server reads is declared in `src/env.ts` with `defineEnvVars`
  (all optional, with `schema: optional`). Add a variable there before importing it.
- `$service-worker` was removed; the service worker uses `$app/manifest` / `$app/paths`.
- Type-checking uses the generated config at `node_modules/$app/tsconfig.json`,
  extended by the root `tsconfig.json`.

## Layout

```
src/
  app.css                  design tokens, resets, global utilities
  app.html                 HTML shell
  env.ts                   declares the environment variables
  hooks.server.ts          session lookup + security headers
  lib/
    CustomerApp.svelte     customer page composition
    components/            customer UI (menu, cart, sheets, tracking, toast)
    data/menu.ts           demo catalogue used to seed the database
    server/                server-only modules (never import from client code)
    services/api.ts        the browser's only door to the backend
    state/                 cart, table context, notifications, ratings
    types.ts               shared view models
  routes/
    +page.svelte           customer menu
    admin/                 dashboard (layout guard in +layout.server.ts)
    admin/login/           staff sign in
    api/menu/              GET public catalogue (optional ?t= table token)
    api/orders/            POST create order
    api/orders/[id]/       GET track order
    api/orders/[id]/cancel POST cancel while pending
    api/orders/[id]/reviews POST rate an item
    api/telegram/dispatch  GET retry failed Telegram sends (cron, CRON_SECRET)
```

Server modules:

- `db.ts` – Postgres adapter, schema, migrations, first-run seeding
- `catalog.ts` – menu, table tokens, settings (orders open, pending lifetime)
- `orders.ts` – order creation, tracking, status changes, monthly queries
- `analytics.ts` – monthly archive series (days, hours, products, tables)
- `loyalty.ts` – stamp card (phone-based), redemption, regulars summary
- `auth.ts` – database-backed admin sessions
- `password.ts` – scrypt hashing
- `rate-limit.ts` – fixed-window counters in Postgres
- `images.ts` – product photo upload and cleanup
- `telegram.ts` – notification outbox delivery
- `time.ts` – Cairo-local date helpers

## Data model (Postgres)

`categories`, `products`, `option_groups`, `option_choices`, `tables` (with random QR
`token`), `orders` (with optional `customer_phone`), `order_lines`, `order_line_options`,
`reviews`, `loyalty_redemptions`, `notification_outbox`, `settings`, `admin_users`,
`admin_sessions`, `rate_limits`.

Schema changes go in `SCHEMA` in `src/lib/server/db.ts`. For columns added to existing
tables, use `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` in `migrateTables()` **and create
indexes on them after the ALTER**, never in the schema batch (that broke production once).
Migrations are idempotent and run once per server instance through `ready()`.

## Invariants (do not break)

- The browser submits **only identifiers and quantities** for orders: product IDs, option
  IDs, quantity, note, optional phone. Prices and totals are always recalculated on the
  server from database values.
- Table identity comes from the QR **token** (`?t=`), never a plain table number.
- Required option groups are enforced, and every option must belong to that product.
- Order creation, its line snapshots and the Telegram outbox row are one transaction.
  A Telegram failure must never lose an order.
- Order IDs are unguessable (`RC-` + random code) and are the tracking secret.
- One pending order per table; rate limits apply per IP and per table.
- Reviews need a real ready/completed order containing the item, and are unique per
  order + item. Phone numbers are never returned by the public tracking API.
- Admin data and mutations require a staff session; actions re-check it server-side.
- Staff login locks after 5 failed attempts. Sessions are stored in the database, so
  logout and password changes revoke them.

## Customer experience rules

- Phone first; tablet second. Nothing may require a desktop.
- Cart/checkout/tracking are sheets. The table badge and cart live in the glass header.
- The frosted-blur aesthetic is part of the brand: keep `backdrop-filter` on the header,
  category bar, card panels and toast. Do not replace it with flat opaque blocks.
- Respect `prefers-reduced-motion` in both CSS and JS-driven scrolling/transitions.
- Touch targets at least 44px. Focus states must stay visible.
- Prices are whole EGP. Times are shown in Africa/Cairo.

## Design system

- The only hues are in the `colors` file and mirrored as CSS custom properties in
  `src/app.css` (`--bg`, `--surface`, `--ink`, `--ink-inverse`, `--cta`, `--secondary`,
  `--border`, `--border-strong`, `--surface-tint`). Do not introduce new hues.
- Fonts are self-hosted in `static/fonts`: Inria Sans (UI), Inria Serif (display),
  Great Vibes (one restrained accent). No Google Fonts at runtime.
- `DESIGN.md` records the visual system, `PRODUCT.md` the product truth.
- When a screenshot or Figma file conflicts with the docs, ask rather than invent.

## Environment

Declared in `src/env.ts`, documented in `.env.example` and `README.md`:

- `DATABASE_URL` – Neon Postgres connection string (empty = embedded local Postgres)
- `ADMIN_USERNAME` / `ADMIN_PASSWORD` – first staff account, seeded only into an empty DB
- `BLOB_READ_WRITE_TOKEN` – Vercel Blob for photo uploads
- `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` – new-order notifications
- `CRON_SECRET` – bearer secret for `/api/telegram/dispatch`

Never commit real values, `.env`, database files or uploads.

## Local state and git hygiene

Ignored: `local-pg/`, `static/uploads/`, `node_modules/`, `.svelte-kit/`, `.vercel/`,
`.env`, `dist/`.
Embedded Postgres holds an exclusive lock on `local-pg/`: stop the dev server before
opening it with another PGlite process.
Untracked agent scaffolding (`.agents/`, `.claude/`, `agent/`, `skills-lock.json`) is
local tooling; leave it out of commits unless asked.

## Deployment

Pushing to `main` deploys through the Vercel Git integration. The Vercel project is
`re-co` (`prj_54ZioxtFkgh2ibdr86UkVBlRmmic`) on team `decodric-8223s-projects`.
A daily Vercel cron hits the Telegram retry endpoint (`vercel.json`).

Check a deployment with `vercel` MCP tools (`list_deployments`, `list_deployment_events`)
rather than guessing. Vercel CLI is not necessarily logged in on this machine.

## CSS gotcha

Vite 8 minifies CSS with Lightning CSS. When a standard property and its `-webkit-`
twin are both written by hand, Lightning CSS keeps only the prefixed one. Declare the
standard property only (`backdrop-filter`, `mask-image`, …) and let it add prefixes.
Browser targets are set in `vite.config.ts`.
