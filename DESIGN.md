# Design System

Tokens live in `src/index.css`. Colour/spacing/radius tokens are defined in `:root`
(`@theme inline` maps them to Tailwind utilities); the fluid type scale is a second
`@theme inline` block. Dark mode overrides live under `.dark`.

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

Brand ramp: `--brand-navy`, `--brand-teal`, `--brand-cyan`, `--brand-green`,
`--brand-amber`, `--brand-violet`. Gradients: `--brand-gradient`,
`--brand-gradient-bg`, `--brand-gradient-soft`.

Utilities: `.grad-text`, `.grad-bg`, `.grad-bg-soft`, `.glow-primary`, `.glass`.

## Typography

Fonts: Inter (LTR), Cairo (`html[lang="ar"]`).

Fluid scale — every step interpolates `clamp(min, preferred, max)` between mobile
and desktop, so headings need no `sm:` size overrides:

| Utility | Range | Line height |
| --- | --- | --- |
| `text-hero` | 36 → 60 px | 1.05 |
| `text-display` | 30 → 48 px | 1.1 |
| `text-title` | 24 → 36 px | 1.2 |
| `text-heading` | 20 → 28 px | 1.3 |

Body copy keeps Tailwind's default `text-sm`/`text-base`/`text-lg`.

## Spacing & radius

- Spacing: Tailwind's 4px scale (`gap-*`, `p-*`). Section rhythm uses
  `py-20 sm:py-24`; keep new sections on that cadence.
- Radius: `--radius: 1rem`; `rounded-sm/md/lg/xl` derive from it. Surfaces use
  `rounded-2xl`, pills and controls use `rounded-md`/`rounded-full`.

## Elevation

Cards use the shared shadows in `.card-soft` / `.card-lift`; `.card-lift` adds a
hover lift (`-translate-y-0.5`, border tint) and a reduced-motion-guarded
`:active` press. Prefer these over ad-hoc shadows.

## Motion

- Micro-interactions: 150ms `ease-out`, transform/opacity only
  (`button.tsx` uses `motion-safe:active:scale-[0.97]`).
- Cards: 200ms `ease-out` on transform/box-shadow/border-color.
- Entrance: `.fade-up-start` — 600ms `cubic-bezier(0.21, 0.47, 0.32, 0.98)`
  fade + 16px rise, staggered with `.fade-up-delay-1..6` (70ms steps). Initial
  state via `@starting-style`, with a `.js-fallback` / `.is-visible`
  IntersectionObserver path (`EntranceObserver`) for older Safari.
- Ambient: `.animate-float`, `.animate-drift`, `.animate-pulse-ring`,
  `.animate-shimmer`.
- All structural motion is disabled under `@media (prefers-reduced-motion: reduce)`.

## Accessibility

- `.skip-link` (visually hidden until focused) targets `#main` on the landing page.
- Focus uses `:focus-visible` with `--ring`; do not remove outlines without a
  replacement.
- Contrast: tokens target WCAG AA in both light and dark themes.
