import { useI18n } from "@/i18n/i18n";

/**
 * Verbatim implementation of the pasted styled-components ripple loader —
 * identical markup, class names and CSS values (see index.css), with the site
 * glyph as the centered logo and the role/progressbar + status announcement
 * wrapper kept for accessibility. Path fill attributes are omitted so the
 * original grey→white color-change pulse inherits into the glyph, as in the
 * source component.
 */
export function LoadingScreen({ label }: { label?: string }) {
  const { t } = useI18n();
  const text = label ?? t.loadingPreparing;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-background px-6">
      <div className="qp-ripple" role="progressbar" aria-label={text}>
        <div className="loader">
          <div className="box">
            <div className="logo" aria-hidden="true">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 52 52" className="svg">
                <g transform="rotate(-45 26 26)">
                  <rect x="10" y="16" width="32" height="12" rx="6" opacity="0.85" />
                  <rect x="26" y="16" width="16" height="12" opacity="0.85" />
                </g>
                <path d="M22 14 h8 v6 h6 v8 h-6 v6 h-8 v-6 h-6 v-8 h6 z" opacity="0.95" />
                <circle cx="38" cy="38" r="4" />
              </svg>
            </div>
          </div>
          <div className="box" />
          <div className="box" />
          <div className="box" />
          <div className="box" />
        </div>
      </div>
      <p className="text-sm font-medium text-muted-foreground" role="status" aria-live="polite">
        {text}
      </p>
    </div>
  );
}
