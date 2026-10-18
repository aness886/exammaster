# Design System

Tokens live in `src/index.css`. Colour/spacing/radius/elevation tokens are defined in `:root` (`@theme inline` maps them to Tailwind utilities); the fluid type scale is a second `@theme inline` block. Dark mode overrides live under `.dark`.

## Colour

Semantic tokens (OKLCH), each with a `.dark` override where relevant:

| Token | Use |
| --- | --- |
| `--background` / `--foreground` | Page background and default text |
| `--card` / `--card-foreground` | Raised surfaces |
| `--popover` / `--popover-foreground` | Menus, dialogs |
| `--primary` / `--primary-foreground` | Primary actions |
| `--secondary`, `--muted`, `--accent` | Subtle fills and hover states |
| `--destructive` | Errors and destructive actions |
| `--border`, `--input`, `--ring` | Borders, inputs, focus ring |
| `--chart-1..5` | Data visualisation |
| `--sidebar*` | Sidebar surface |

Light theme surfaces are near-neutral (chroma ≤ 0.01) — no hue-tinted dark backgrounds. Dark theme uses low-chroma ink surfaces (chroma ~0.01) for maximum focus contrast. Primary is a single restrained royal-blue accent (`oklch(0.62 0.18 255)`).

No multi-hue gradients or brand ramps. Every surface is one solid OKLCH value.

Utilities: `.surface-premium`, `.card-soft`, `.card-lift`, `.is-selected`, `.is-selected-strong`, `.glass`, `.frosted`.

## Typography

Fonts: **Inter** (body + UI), **Fraunces** (display headings only), **IBM Plex Mono** (code + terminal text), **IBM Plex Sans Arabic** (RTL body).

Fluid scale — every step interpolates `clamp(min, preferred, max)` between mobile and desktop, so headings need no `sm:` size overrides:

| Utility | Range | Line height |
| --- | --- | --- |
| `text-hero` | 36 → 60 px | 1.05 |
| `text-display` | 30 → 48 px | 1.1 |
| `text-title` | 24 → 36 px | 1.2 |
| `text-heading` | 20 → 28 px | 1.3 |

Body copy keeps Tailwind's default `text-sm`/`text-base`/`text-lg`.

## Spacing & radius

- Base grid: **4 px** (`--grid`).
- Spacing: Tailwind's 4px scale (`gap-*`, `p-*`). Section rhythm uses `py-20 sm:py-24`; keep new sections on that cadence.
- Radius tokens (derived from `--radius: 0.625rem`):
  - `--radius-sm` → 0.375 rem (small controls)
  - `--radius-md` → 0.5 rem (inputs, tags)
  - `--radius-lg` → 0.625 rem (base card)
  - `--radius-xl` → 0.875 rem (elevated cards, glass)
  - `--radius-2xl` → 1.25 rem (page panels, heroes)
  - `--radius-3xl` → 1.5 rem (max-radius containers)

Default card radius: `var(--radius-xl)`. Controls use `var(--radius-md)`.

## Elevation

Card surfaces use flat fills with a 1 px border (`border border-border`) and a single subtle shadow layer:

- `.surface-premium` — default elevated panel (`--shadow-sm`)
- `.card-soft` — subtle presence (`--shadow-xs`)
- `.card-lift` — hover-responsive variant with border-tint transition
- `.is-selected` / `.is-selected-strong` — focused ring + border accent

Shadows are single-layer `rgba` values, no multi-stop or glow shadows.

## Motion

- Micro-interactions: 80 ms (short) / 120 ms (default) — linear or `ease-out`, transform/opacity only.
- Cards: 120 ms on transform/box-shadow/border-color.
- Entrance: `.fade-up-start` — 400 ms `cubic-bezier(0.21, 0.47, 0.32, 0.98)` fade + 16 px rise, staggered with `.fade-up-delay-1..6` (70 ms steps). Initial state via `@starting-style`, with a `.js-fallback` / `.is-visible` IntersectionObserver path (`EntranceObserver`) for older Safari.
- Ambient motion (`animate-float`, `animate-drift`, etc.) is intentional and sparing; never decorative.
- All structural motion is disabled under `@media (prefers-reduced-motion: reduce)`.

## Accessibility

- `.skip-link` (visually hidden until focused) targets `#main` on the landing page.
- Focus uses `:focus-visible` with `--ring`; do not remove outlines without a replacement.
- Contrast: tokens target WCAG AA in both light and dark themes (foreground/background ≥ 4.5 : 1, primary/text ≥ 3 : 1 for large text).
- Touch targets: 44 × 44 px minimum per HyperOS specification.
