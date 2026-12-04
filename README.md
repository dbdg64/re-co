# Re&Co — customer ordering prototype

A mobile-first, table-aware digital menu prototype built with **Svelte 5 + Vite + TypeScript**.

## Run

```bash
npm install
npm run dev
```

Open the QR-style entry with a table identifier, for example:

```
http://localhost:5173/?table=12
```

Without `?table=`, the interface still works for browsing but clearly reports that no table was detected and disables order submission.

## Demo menu data

The menu is **clearly labelled sample data**, not Re&Co's real menu. No public Re&Co menu exists online.

- `src/lib/data/menu.ts` has 7 categories and 25 items. Names, categories and EGP prices are representative, referenced from published Cairo café menus — [SKY9](https://sky9eg.com/menu/) and [Arabica Express via EGMenus](https://www.egmenus.com/restaurant/arabica-express). Option price deltas (Large +15 EGP, oat milk +50, extra shot +35, flavour +30) follow those menus' published additions.
- Product photos in `public/images/` are licensed Wikimedia Commons images, optimized for the prototype. Full source, license and author details are in `ATTRIBUTION.md`.
- Per-item ratings and review counts in `menu.ts` are demo values, not real customer reviews. In production they must come from a backend review aggregate; do not present invented social proof as real.
- Customers can rate items they ordered from the tracking panel once the order is **Ready** or **Completed**. `submitReview()` sends only `{ orderId, productId, rating }`; the prototype adapter validates the order state and item, then saves the rating locally. Cards show "You rated N out of 5". Production must validate server-side and deduplicate by order + item — no account is needed.
- The UI flags the menu as "Sample menu" and the footer says "Prototype menu — sample items and prices."

Replace the demo data with the backend catalogue and the café's own photography before production.

## What is real here

- Design tokens from `colors` and the variables in `Re&Co.fig` (9 colors, radii 4/8/16/24/32).
- Self-hosted **Inria Sans**, **Inria Serif**, and one restrained **Great Vibes** accent.
- Responsive layout, keyboard-operable flows, labelled controls, visible focus, loading/empty/error/unavailable states.
- A typed service boundary in `src/lib/services/api.ts`.

## What is prototype only

- Orders are kept in memory for the current session; a last-order reference is kept in `localStorage` so tracking works on reload.
- Order status is simulated: it advances through Pending → Accepted → Preparing → Ready → Completed every 7 seconds. "Check again" is throttled to one request per second and disabled while a check is in flight. Orders and their status are kept in `localStorage`, so tracking survives reloads and hot module replacement. No backend is involved.
- When an order becomes **Ready** (or is rejected/cancelled), an in-page toast appears even if the tracking panel is closed or the tab is in the background, and the tab title shows the state. "View order" opens tracking. If the customer opts in via **Enable order alerts** in the confirmation sheet, the registered service worker also shows a browser notification; this works while the browser is open but cannot reach a fully closed browser. True background push requires a backend push service. Browser alerts need a secure origin (HTTPS/localhost); the in-page toast works everywhere.

## Backend contract

Production must keep these rules:

- The backend is the source of truth for catalogue, availability, prices, totals, and order state.
- The browser sends only product IDs, option IDs, quantities, and an optional note — **never a price or total** (`OrderRequest` in `src/lib/types.ts`).
- Table identifiers from the QR code are validated server-side.
- Customers need no account.
- Staff dashboard access requires authentication.
- Orders are persisted before any Telegram notification; notification failures must never lose an order, and retries must be possible.
- Dashboard and Telegram bot talk to the same backend as this frontend.
- Reviews are validated and deduplicated server-side by order + item; the browser never submits an aggregate or a price.

## Design notes

`PRODUCT.md` records product truth; `DESIGN.md` records the visual system. The greys and Inter in `wireframe.png` were scratch placeholders, not the identity.

FigCraft MCP was initially configured with a non-existent package (`npx figcraft-mcp`, npm 404). The working server ships with the FigCraft desktop app as `figcraft-cli mcp --headless --automation-read-root <dir> --automation-write-root <dir>`. It was verified by opening `Re&Co.fig` through MCP and rendering the Mobile frame. The design was also parsed directly from its binary archive as a cross-check.
# re-co
# re-co
# re-co
# re-co
# re-co
