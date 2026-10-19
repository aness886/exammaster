import { useI18n } from "@/i18n/i18n";

/**
 * Ripple loading screen: concentric frosted discs pulsing outward with the
 * site brand mark frosted behind them (same glyph as Brand.tsx LogoV1).
 * Colors come from the theme tokens in index.css; a11y roles kept from the
 * previous loader: indeterminate progressbar + polite status text.
 */
export function LoadingScreen({ label }: { label?: string }) {
  const { t } = useI18n();
  const text = label ?? t.loadingPreparing;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-9 bg-background px-6">
      <div className="qp-ripple" role="progressbar" aria-label={text}>
        <span className="qp-box qp-b1" />
        <span className="qp-box qp-b2" />
        <span className="qp-box qp-b3" />
        <span className="qp-box qp-b4" />
        <span className="qp-box qp-b5" />
        <span className="qp-logo" aria-hidden="true">
          {/* Site brand mark tile — keep in sync with Brand.tsx LogoV1 */}
          <span className="qp-tile">
            <svg viewBox="0 0 52 52" aria-hidden="true">
              <g transform="rotate(-45 26 26)">
                <rect x="10" y="16" width="32" height="12" rx="6" fill="white" />
                <rect x="26" y="16" width="16" height="12" fill="white" opacity="0.85" />
              </g>
              <path d="M22 14 h8 v6 h6 v8 h-6 v6 h-8 v-6 h-6 v-8 h6 z" fill="white" opacity="0.95" />
              <circle cx="38" cy="38" r="4" fill="white" />
            </svg>
          </span>
        </span>
      </div>
      <p className="text-sm font-medium text-muted-foreground" role="status" aria-live="polite">
        {text}
      </p>
    </div>
  );
}
