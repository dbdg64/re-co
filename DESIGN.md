# Design System — Re&Co

Source of truth: `colors`, Figma variables in `Re&Co.fig`, and the moodboard canvas. The wireframe greys and Inter were placeholders and are not part of the system.

**Approved direction (2026-12-07): “Retro Diner”** replaces the original low-chroma warm neutrals, which read too calm for the brand. The old palette is retained in `Re&Co.fig` for reference only.

## Color roles

| Role | Token | Value | Use |
|---|---|---|---|
| Background | `--bg` | `#FFF3E0` | Page ground |
| Surface | `--surface` | `#FFFDF6` | Cards, sheets, alternate sections |
| Ink | `--ink` | `#1E120A` | Headings and body text |
| Inverse ink | `--ink-inverse` | `#FFF4E8` | Text on ink and CTA surfaces |
| Accent / CTA | `--cta` | `#C7351B` | Primary actions, focus ring |
| Secondary | `--secondary` | `#1F7A73` | Support text, chips, icons, selected states |
| Highlight | `--accent` | `#F4B41A` | Table badge, status, decoration — always with ink text |
| Hairline | `--border` | `#1E120A` at 12–16% | Separators and card edges |

Contrast check: ink on bg ≈ 17:1; ink on surface ≈ 17:1; inverse ink on CTA ≈ 4.9:1; secondary on bg ≈ 4.7:1 (small text minimum); ink on highlight ≈ 10.5:1. Never set inverse ink on highlight, or highlight text on bg.

## Radius scale (from Figma variables)

`--radius-xs` 4 · `--radius-s` 8 · `--radius-reg` 16 · `--radius-l` 24 · `--radius-xl` 32

Buttons/chips 8–16, cards 16, bottom sheet 24 (top corners).

## Typography

- UI/body: **Inria Sans** (400, 500, 600)
- Display: **Inria Serif**
- Accent: **Great Vibes** — one restrained use only (hero tagline), never prices, labels, or body.
- Scale: 12 / 14 / 16 / 18 / 24 / 32 / 40px
- Line height: body 1.5, headings 1.1; display tracking max -0.04em.
- Body measure 65–75ch where applicable.

## Spacing

4px base: 4 / 8 / 12 / 16 / 24 / 32 / 48. Gutters 16px mobile, 24 tablet, 32 desktop.

## Breakpoints

Base 390 → 480 → 768 → 1024. Max container 1280. Product grid: 2 columns mobile, 3 at 768, 4 at 1024.

## Motion

One authored moment per surface: sheet/tab transitions with exponential ease-out, 180–260ms, respecting `prefers-reduced-motion`. No scattered entrance animations.

## States

Every interactive component defines: default, hover, focus-visible, active, disabled, loading, empty, error, selected, unavailable.
