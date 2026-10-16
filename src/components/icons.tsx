import { createContext, useContext, useId, type SVGProps } from "react";

/**
 * QuizPharm hand-drawn icon set: 24x24, round caps, currentColor linework
 * with one indigo→violet gradient accent per glyph. Same metrics as Lucide
 * so they drop into any `icon:` slot unchanged.
 */

type IconProps = SVGProps<SVGSVGElement>;

const GradientId = createContext("");

function Frame({ children, ...props }: IconProps) {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = `qp-${raw}`;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <defs>
        <linearGradient id={id} x1="4" y1="4" x2="20" y2="20">
          <stop offset="0" stopColor="#4F46E5" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <GradientId.Provider value={id}>{children}</GradientId.Provider>
    </svg>
  );
}

function Accent({
  line = false,
  children,
}: {
  line?: boolean;
  children: React.ReactNode;
}) {
  const id = useContext(GradientId);
  return line ? (
    <g stroke={`url(#${id})`} fill="none">{children}</g>
  ) : (
    <g fill={`url(#${id})`} stroke="none">{children}</g>
  );
}

/** Home — roof line with a filled gradient door. */
export function HomeIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Accent>
        <rect x="10.6" y="13.5" width="2.8" height="5" rx="1" />
      </Accent>
      <path d="m4 11 8-7 8 7" />
      <path d="M6.5 9.5V20h11V9.5" />
    </Frame>
  );
}

/** Dashboard dial — gauge face with gradient needle. */
export function DashIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path d="M4 14a8 8 0 1 1 16 0" />
      <Accent line>
        <path d="M12 14 16 9.5" strokeWidth={2.4} strokeLinecap="round" />
      </Accent>
      <circle cx="12" cy="14" r="1.4" fill="currentColor" stroke="none" />
      <path d="M4 18h16" opacity={0.5} />
    </Frame>
  );
}

/** Missed/target — rings with a gradient bullseye. */
export function TargetIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4.5" opacity={0.55} />
      <Accent>
        <circle cx="12" cy="12" r="1.8" />
      </Accent>
    </Frame>
  );
}

/** Flashcards — fanned stack with gradient top card edge. */
export function CardsIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path d="M7 8.5 12 6l7 4-7 4z" opacity={0.55} />
      <path d="M5 12.5 12 16l7-3.5" />
      <Accent line>
        <path d="M5 16.5 12 20l7-3.5" strokeWidth={2.4} />
      </Accent>
    </Frame>
  );
}

/** Search — lens with gradient glint. */
export function SearchIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
      <Accent>
        <circle cx="8.8" cy="8.8" r="1.6" />
      </Accent>
    </Frame>
  );
}

/** Bookmarks — ribbon with gradient fold. */
export function BookmarkIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path d="M7 4h10v16l-5-3.5L7 20z" />
      <Accent line>
        <path d="M7 4h10v4H7z" opacity={0.85} />
      </Accent>
    </Frame>
  );
}

/** Stats — rising bars with gradient tip on the lead bar. */
export function StatsIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path d="M4 20h16" opacity={0.5} />
      <path d="M7 20v-5M12 20V9M17 20v-8" />
      <Accent>
        <circle cx="12" cy="6.5" r="1.7" />
      </Accent>
    </Frame>
  );
}

/** Sims/trophy — cup with gradient bowl. */
export function TrophyIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path d="M8 5h8v5a4 4 0 0 1-8 0z" opacity={0.55} />
      <Accent>
        <path d="M8 5h8v3H8z" opacity={0.9} />
      </Accent>
      <path d="M8 7H5.5a2.5 2.5 0 0 0 0 5H8M16 7h2.5a2.5 2.5 0 0 1 0 5H16" />
      <path d="M12 14v3M8.5 20h7M10 17h4" />
    </Frame>
  );
}
