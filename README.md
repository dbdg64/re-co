# Re&Co

A table-aware coffee-shop ordering app: a phone-first customer menu, a staff
dashboard for orders and the catalogue, and a small API in one SvelteKit
project.

Built with **Svelte 5 + SvelteKit 3 + TypeScript** and **Postgres**: embedded
Postgres (PGlite) in development, Neon Postgres in production.

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Open a table's QR link. Tokens are random and per table; copy the link from
**/admin → Tables**:

```
http://localhost:5173/?t=<table-token>
```

Without a valid `?t=` token, the menu still works for browsing, but the cart
explains that ordering needs a table and the server rejects the order.
Plain `?table=12` links are intentionally not accepted.

Staff dashboard: <http://localhost:5173/admin/login>

- Development credentials: `admin` / `reco-admin`
- Set `ADMIN_USERNAME` and `ADMIN_PASSWORD` before the first run to seed your own.
- The account is seeded only into an empty database. Delete `local.db` to reseed.

## Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection string. Leave empty for embedded local Postgres. |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | First staff account, seeded into an empty database. |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob token for uploaded product photos. In development, photos go to `static/uploads/`. |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Optional new-order notifications. |
| `CRON_SECRET` | Protects the Telegram retry endpoint. |

## How it is organised

```
src/routes/
  +page.svelte              customer menu (client-rendered)
  admin/                    protected dashboard (orders, menu, availability)
  admin/login/              staff sign in
  api/menu/                 public catalogue
  api/orders/               create an order
  api/orders/[id]/          track an order
  api/orders/[id]/reviews/   rate an item after the order is ready
  api/telegram/dispatch/    retry failed notifications (cron)
src/lib/
  components/               customer UI
  server/                   database, catalogue, orders, auth, Telegram
  services/api.ts           the browser's only door to the backend
  state/                    cart, table context, notifications
```

`src/lib/server/*` is server-only. The browser talks to it through the HTTP
endpoints, never by importing it.

## Backend rules the code enforces

- The browser sends only product IDs, option IDs, quantities and an optional
  note. **Prices and totals are always recalculated on the server.**
- QR table identifiers are checked against the `tables` table.
- Required option groups are enforced, and each choice must belong to that
  product.
- The order, its line snapshots and a Telegram outbox row are written in one
  transaction. A Telegram failure can never lose an order.
- Order IDs are unguessable (`RC-` plus a random code), so tracking links are
  not enumerable.
- Reviews require a real order containing the item, a ready/completed order,
  and are deduplicated by order + item.
- Stamp cards are optional and keyed by phone number (stored on the order).
  One stamp per non-cancelled order, 8 stamps = a free drink. Customers can
  spend it at checkout (one drink in the order is free) or staff can redeem
  it in the dashboard, and staff can adjust stamps manually. Cancelling an
  order refunds the reward. The dashboard shows regulars and their revenue.
- Admin data and mutations require a signed staff session. Dashboard actions
  re-check the session on the server.

## Database

The schema is created and the demo catalogue is seeded automatically on first
use (`src/lib/server/db.ts`). Development uses an embedded Postgres (PGlite)
stored in `local-pg/`; production uses Neon over HTTPS. The customer menu data originally lived in
`src/lib/data/menu.ts`; that file is now the seed source.

The menu is **clearly labelled sample data**, not Re&Co's real menu. Names,
categories and EGP prices are representative, referenced from published Cairo
café menus ([SKY9](https://sky9eg.com/menu/) and [Arabica Express via
EGMenus](https://www.egmenus.com/restaurant/arabica-express)). Product photos
are licensed Wikimedia Commons images; see `ATTRIBUTION.md`. Ratings and review
counts start as demo values and are updated by real reviews.

## Deploy

Vercel builds the project with `@sveltejs/adapter-vercel` (`npm run build`).

1. Create a Postgres database (Neon is available in the Vercel Marketplace).
2. Add `DATABASE_URL`, `ADMIN_USERNAME` and `ADMIN_PASSWORD` to the Vercel
   project.
3. Optionally add the Telegram variables.
4. Deploy. The schema and demo catalogue seed themselves on the first request.

## Checks

```bash
npm run check   # svelte-check
npm run build
```

## Design notes

`PRODUCT.md` records product truth and `DESIGN.md` records the visual system.
The palette comes from `colors` and the variables in `Re&Co.fig`.
