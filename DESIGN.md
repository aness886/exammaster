# Design System

Tokens live in `src/index.css`. Colour/spacing/radius tokens are defined in
`:root` (`@theme inline` maps them to Tailwind utilities); the fluid type scale
is a second `@theme inline` block. Dark mode overrides live under `.dark`.

## Colour

**Vercel-style: pure near-black background, violet accent, subtle white borders.**

| Token | Use |
| --- | --- |
| `--background` / `--foreground` | Page background (near-black) and default text (white) |
| `--card` / `--card-foreground` | Elevated card surfaces (slightly lighter than bg) |
| `--primary` / `--primary-foreground` | Violet CTA (`oklch(0.65 0.20 295)`) and white text on it |
| `--secondary`, `--muted`, `--accent` | Subtle fills for inactive/secondary elements |
| `--destructive` | Errors and destructive actions |
| `--border` / `--input` / `--ring` | Subtle white borders (`oklch(1 0 0 / 8%)`), focus ring |
| `--chart-1..5` | Data visualisation (violet, cyan, amber, blue, rose) |

Brand accents: `--brand-violet` (primary), `--brand-blue`, `--brand-indigo`,
`--brand-slate`, `--brand-white`.

Gradients:
- `--gradient-hero` — violet→blue→cyan diagonal (landing hero backdrop)
- `--gradient-primary` — violet→blue (CTA buttons, primary actions)
- `--gradient-premium` — dark vertical fade (hero overlays)
- `--gradient-mesh` — dual radial blurs (decorative backgrounds)

Text gradients: `.text-gradient` (white→gray), `.text-gradient-violet` (violet→blue), `.text-gradient-alt` (gray→violet).

## Typography

Fonts: Inter (primary). Headers use `font-weight: 700`, `letter-spacing: -0.02em`.

Fluid scale — every step interpolates `clamp(min, preferred, max)` between mobile
and desktop, so headings need no `sm:` size overrides:

| Utility | Range | Line height |
| --- | --- | --- |
| `text-mega` | 44 → 100 px | 0.9 |
| `text-hero` | 36 → 60 px | 1.05 |
| `text-display` | 30 → 48 px | 1.1 |
| `text-title` | 24 → 36 px | 1.2 |
| `text-heading` | 20 → 28 px | 1.3 |

Arabic: Cairo (`html[lang="ar"]`).

## Spacing & radius

- Spacing: Tailwind's 4px scale (`gap-*`, `p-*`). Section rhythm uses
  `py-20 sm:py-24`; keep new sections on that cadence.
- Radius: `--radius: 0.75rem`; derived tokens `--radius-sm/md/lg/xl/2xl/3xl`.
  Surfaces use `rounded-[var(--radius-lg)]` or `rounded-[var(--radius-xl)]`.

## Elevation

Cards use `--shadow-sm` / `--shadow-md` / `--shadow-lg`. `.card-lift` adds a
hover lift (`-translate-y-0.5`, border tint, shadow upgrade). No glow on cards
by default — use `.glow-primary` only for hero CTAs.

Decorative orbs: `.orb`, `.orb-1`, `.orb-2`, `.orb-3` — large blurred radial
gradients (violet/blue/cyan) positioned at corners, drifting slowly. Use only
on the landing page hero, not inside content panels.

Grid background: `.bg-grid` — subtle 24px white-dot grid at low opacity.

## Glass / surfaces

- `.surface-premium` / `.card-soft` — flat card with border + subtle shadow.
- `.card-lift` — same + hover lift animation.
- `.glass` — semi-transparent card with `backdrop-blur-md` and white border.
- `.glass-dark` — darker glass panel (hero overlays, nav).
- `.frosted` — frosted glass for floating panels/dialogs.

## Motion

- Micro-interactions: 80–120ms `ease-smooth` (cubic-bezier 0.4, 0, 0.2, 1).
- Card lifts: 120ms `ease-smooth` on transform/box-shadow/border-color.
- Entrance: `.fade-up` — 500ms `cubic-bezier(0.16, 1, 0.3, 1)` fade + 12px rise,
  staggered with `.fade-up-delay-1..4` (70ms steps).
- Orb drift: 12–18s slow ease-in-out infinite alternate.
- All structural motion is disabled under `@media (prefers-reduced-motion: reduce)`.

## Accessibility

- `.skip-link` (visually hidden until focused) targets `#main`.
- Focus uses `:focus-visible` with `--ring`.
- Contrast: dark-theme tokens target WCAG AA (white on near-black, violet on
  near-black passes 4.5:1).
