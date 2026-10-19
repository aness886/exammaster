import { useI18n } from "@/i18n/i18n";

/**
 * Pharmaceutical trituration loading screen: a deep white porcelain mortar
 * with a visible grinding pestle in front of the bowl, wrapped in a thin
 * indeterminate progress ring. Ring/shadow colors are theme tokens
 * (--primary/--border/--foreground); porcelain neutrals are object shading.
 */
export function LoadingScreen({ label }: { label?: string }) {
  const { t } = useI18n();
  const text = label ?? t.loadingPreparing;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-background px-6">
      <svg viewBox="0 0 120 120" role="progressbar" aria-label={text} className="size-48 sm:size-56">
        <defs>
          <linearGradient id="qpPorcelain" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="0.55" stopColor="#F2F3F6" />
            <stop offset="1" stopColor="#D9DCE1" />
          </linearGradient>
          <linearGradient id="qpSheen" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="qpPestle" x1="50" y1="46" x2="76" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#E4E7EA" />
            <stop offset="1" stopColor="#F7F8FA" />
          </linearGradient>
          <radialGradient id="qpBowlInner" cx="0.5" cy="0.3" r="0.9">
            <stop offset="0" stopColor="#C9CDD2" />
            <stop offset="1" stopColor="#9EA3AA" />
          </radialGradient>
        </defs>

        {/* Thin indeterminate ring — the only real progress the app knows is "in flight". */}
        <circle cx="60" cy="60" r="57" fill="none" stroke="var(--border)" strokeWidth="2" />
        <g className="qp-loader-ring">
          <circle
            cx="60"
            cy="60"
            r="57"
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeDasharray="72 286"
          />
        </g>

        {/* Decorative illustration — hidden from assistive tech. */}
        <g aria-hidden="true">
          {/* layered soft ground shadow */}
          <ellipse cx="60" cy="97" rx="30" ry="4.5" fill="var(--foreground)" opacity="0.11" />
          <ellipse cx="60" cy="96.5" rx="21" ry="3.2" fill="var(--foreground)" opacity="0.08" />

          {/* pedestal foot */}
          <rect x="51" y="88" width="18" height="6.5" rx="3" fill="url(#qpPorcelain)" />
          <rect x="51" y="92" width="18" height="2" rx="1" fill="#D2D5DA" opacity="0.85" />

          {/* deep porcelain bowl */}
          <path d="M30 48 C 31 70 40 89 60 89 C 80 89 89 70 90 48 A 30 9.5 0 0 1 30 48 Z" fill="url(#qpPorcelain)" />
          <ellipse cx="44.5" cy="63" rx="7" ry="13.5" fill="url(#qpSheen)" opacity="0.85" transform="rotate(-14 44.5 63)" />

          {/* open mouth with visible depth */}
          <ellipse cx="60" cy="48" rx="27.5" ry="8.5" fill="url(#qpBowlInner)" />

          {/* fine powder mound with grains */}
          <ellipse cx="60" cy="46" rx="21.5" ry="5.8" fill="#EDEEF1" />
          <ellipse cx="66" cy="45.2" rx="13" ry="3.2" fill="#F6F7F9" opacity="0.9" />
          <g fill="#9CA0A7" opacity="0.9">
            <circle cx="48" cy="47.5" r="0.8" />
            <circle cx="52" cy="44.6" r="0.6" />
            <circle cx="56" cy="48.6" r="0.7" />
            <circle cx="60" cy="44.2" r="0.85" />
            <circle cx="63" cy="46.8" r="0.55" />
            <circle cx="67" cy="45.2" r="0.8" />
            <circle cx="71" cy="47.2" r="0.6" />
            <circle cx="74" cy="44.9" r="0.55" />
            <circle cx="58" cy="42.9" r="0.5" />
            <circle cx="66" cy="42.6" r="0.5" />
            <circle cx="45" cy="45.9" r="0.5" />
            <circle cx="69" cy="49.3" r="0.55" />
          </g>

          {/* front rim lip */}
          <path d="M29 48 A 31 9.5 0 0 0 91 48" fill="none" stroke="#DFE2E6" strokeWidth="2.2" />

          {/* pestle cast shadow on the powder */}
          <ellipse cx="56" cy="50" rx="9" ry="2.6" fill="var(--foreground)" opacity="0.12" />

          {/* pestle — gentle grinding motion, pivoting at the knob */}
          <g className="qp-loader-pestle" style={{ transformBox: "view-box", transformOrigin: "76px 29px" }}>
            <path d="M50.5 44 L76 29" stroke="url(#qpPestle)" strokeWidth="9.5" strokeLinecap="round" />
            <circle cx="50.5" cy="44" r="6.8" fill="#FFFFFF" stroke="#E3E5E9" strokeWidth="0.7" />
            <ellipse cx="49.5" cy="46.8" rx="3" ry="1.8" fill="#E6E8EB" opacity="0.7" />
            <circle cx="76" cy="29" r="4.6" fill="#F2F3F5" />
            <circle cx="74.8" cy="27.8" r="1.6" fill="url(#qpSheen)" />
          </g>
        </g>
      </svg>

      <p className="text-sm font-medium text-muted-foreground" role="status" aria-live="polite">
        {text}
      </p>
    </div>
  );
}
