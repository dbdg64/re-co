# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Svelte 5 + Vite + TypeScript (user's explicit choice after comparing with React).

## Users

- Dine-in customers who scan a QR code at their table. No account, no login. They browse the menu, customize where applicable, build a cart, submit an order, and follow its status.
- Café staff who receive and manage incoming orders.
- Owner who manages products, categories, prices, availability, and orders.

## Product Purpose

A digital menu and dine-in ordering system. The table is identified by the QR entry point. Payment is cash at the café. Success is a customer submitting an order without friction and the café receiving it reliably.

## Positioning

Table-aware QR ordering: the table context travels with the customer through ordering and tracking, while the backend remains the single source of truth for catalogue, availability, prices, and order state.

## Operating Context

- QR at table → website opens with the table already identified.
- Order lifecycle: Pending → Accepted → Preparing → Ready → Completed; orders can also be rejected or cancelled.
- Cash payment at the counter; no online payment, no delivery, no reservations, no customer accounts, no loyalty, no multi-branch, no advanced inventory.
- Staff dashboard and Telegram bot communicate with the same backend as the customer site.

## Capabilities and Constraints

- Frontend prototype only until a backend exists; mock data must be clearly labelled as sample data.
- Prices and totals must come from trusted database values. The browser must never submit a computed total.
- Table identification must be validated server-side.
- Dashboard access must require authentication.
- Orders must be persisted before Telegram notification; notification failures must never lose an order; retries must be possible.
- Open product decisions: whether "Dinner" is a real category, real menu copy/prices, product photography, address, opening hours, and social links.

## Brand Commitments

- Name: Re&Co.
- Palette: “Retro Diner”, approved 2026-12-07 (replaces the original neutrals) — #FFF3E0 ground, #FFFDF6 surface, #1E120A ink, #C7351B CTA, #1F7A73 secondary, #F4B41A highlight. No new hues without approval.
- Typography: Inria Sans for UI, Inria Serif for display; one restrained Great Vibes accent (hero tagline only). Inter in the wireframe was scaffolding, not the identity.
- Greys in the wireframe were scratch placeholders, not design intent.
- Warm, clean, modern coffee-shop character; avoid generic templates.

## Evidence on Hand

- `Re&Co.fig` — wireframe frame, tokens (9 colors, radii 4/8/16/24/32), moodboard with café interiors and Inria/Great Vibes specimens. Parsed directly; no Figma MCP available.
- `wireframe.png`, `colors`, `AdobeColor-Coffee.jpeg`.
- No real Re&Co product data, product photographs, or business copy beyond "Cairo, Egypt". The current menu is explicitly labelled demo data sourced from published Cairo café menus and licensed Commons photos (`ATTRIBUTION.md`); it must not be presented as Re&Co's real prices or menu.

## Product Principles

1. The customer's next action is always obvious: browse, add, review, submit, track.
2. Table context is visible wherever it changes the meaning of an action.
3. The backend decides facts; the frontend presents them and reports state honestly.
4. Every interactive element names its action and has visible focus and feedback.
5. The warm identity comes from palette, type, and spacing — not decoration.

## Accessibility & Inclusion

WCAG AA target: 4.5:1 for body text, 3:1 for large text, 44×44px minimum touch targets, keyboard operable flows, labelled icons, announced status changes. Mobile-first with one-handed use in mind.
