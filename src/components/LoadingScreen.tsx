import { useI18n } from "@/i18n/i18n";

/**
 * Pharmaceutical trituration loading screen: a white porcelain mortar and
 * pestle grinding fine powder, wrapped in a thin indeterminate progress ring.
 * Colors come from the theme tokens (--primary/--border/--foreground); the
 * porcelain neutrals below are inherent object shading, not an accent color.
 */
export function LoadingScreen({ label }: { label?: string }) {
  const { t } = useI18n();
  const text = label ?? t.loadingPreparing;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-7 bg-background px-6">
      <div className="relative size-44 sm:size-52">
        {/* Indeterminate ring — the only real progress the app knows is "in flight". */}
        <svg
          viewBox="0 0 100 100"
          role="progressbar"
          aria-label={text}
          className="absolute inset-0 size-full"
        >
          <circle cx="50" cy="50" r="47" fill="none" stroke="var(--border)" strokeWidth="2" />
          <g className="qp-loader-ring">
            <circle
              cx="50"
              cy="50"
              r="47"
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeDasharray="74 221"
            />
          </g>
        </svg>

        {/* Decorative illustration — hidden from assistive tech. */}
        <svg viewBox="0 0 120 120" aria-hidden="true" className="absolute inset-[17%] size-[66%]">
          <defs>
            <linearGradient id="qpPorcelain" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset="0.62" stopColor="#F2F3F5" />
              <stop offset="1" stopColor="#DFE2E6" />
            </linearGradient>
            <linearGradient id="qpSheen" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="qpBowlInner" cx="0.5" cy="0.25" r="0.9">
              <stop offset="0" stopColor="#D9DBDF" />
              <stop offset="1" stopColor="#B9BCC2" />
            </radialGradient>
          </defs>

          {/* soft ground shadow (theme token at low opacity) */}
          <ellipse cx="60" cy="96" rx="27" ry="5" fill="var(--foreground)" opacity="0.07" />

          {/* pestle — gentle circular grinding motion */}
          <g className="qp-loader-pestle" style={{ transformBox: "view-box", transformOrigin: "70px 28px" }}>
            <path d="M52 46 L70 30" stroke="url(#qpPorcelain)" strokeWidth="8.5" strokeLinecap="round" />
            <circle cx="52" cy="46" r="7" fill="#FFFFFF" />
            <circle cx="48" cy="43" r="2.4" fill="url(#qpSheen)" />
          </g>

          {/* porcelain bowl */}
          <path d="M29 42 C29 64 42 80 60 80 C78 80 91 64 91 42 A31 9 0 0 1 29 42 Z" fill="url(#qpPorcelain)" />
          <rect x="49" y="80" width="22" height="6" rx="3" fill="url(#qpPorcelain)" />
          {/* open bowl mouth + fine powder */}
          <ellipse cx="60" cy="42" rx="29" ry="8" fill="url(#qpBowlInner)" />
          <ellipse cx="60" cy="42.5" rx="23.5" ry="6" fill="#ECEDEF" />
          <ellipse cx="60" cy="44" rx="17" ry="3.6" fill="#D7D9DD" />
          <g fill="#B9B5C0" opacity="0.85">
            <circle cx="49" cy="42.4" r="0.9" />
            <circle cx="55" cy="43.8" r="0.7" />
            <circle cx="63" cy="42.2" r="0.9" />
            <circle cx="69" cy="43.6" r="0.7" />
            <circle cx="58" cy="41.2" r="0.6" />
          </g>
          {/* subtle lighting: sheen on the body + front rim lip */}
          <ellipse cx="46" cy="58" rx="8" ry="15" fill="url(#qpSheen)" opacity="0.8" transform="rotate(-18 46 58)" />
          <path d="M29 42 A31 9 0 0 0 91 42" stroke="#E4E6E9" strokeWidth="2.4" fill="none" />
        </svg>
      </div>

      <p className="text-sm font-medium text-muted-foreground" role="status" aria-live="polite">
        {text}
      </p>
    </div>
  );
}
