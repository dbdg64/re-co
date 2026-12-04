# Design System — Re&Co

Source of truth: `colors`, Figma variables in `Re&Co.fig`, and the moodboard canvas. The wireframe greys and Inter were placeholders and are not part of the system.

## Color roles

| Role | Token | Value | Use |
|---|---|---|---|
| Background | `--bg` | `#DDCECB` | Page ground |
| Surface | `--surface` | `#D9C2AD` | Cards, alternate sections |
| Ink | `--ink` | `#59331D` | Headings and body text |
| Inverse ink | `--ink-inverse` | `#FFFFFF` | Text on dark surfaces (already in wireframe) |
| Accent / CTA | `--cta` | `#8C3503` | Primary actions, focus ring |
| Secondary | `--secondary` | `#A67356` | Surfaces, borders, icons — never small text on light ground |
| Hairline | `--border` | `#59331D` at 12–16% | Derived tint to separate `#D9C2AD` cards from `#DDCECB` ground |

Contrast check: ink on bg 7.18:1; ink on surface 6.40:1; inverse ink on ink 10.96:1; inverse ink on CTA 8.00:1; secondary as text on bg 2.64:1 (prohibited); white on secondary 4.03:1 (prohibited for normal text).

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
