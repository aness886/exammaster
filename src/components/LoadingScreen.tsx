import { useI18n } from "@/i18n/i18n";

/**
 * Ripple loader from the user's pasted styled-components source, with the site
 * glyph as the centered logo. Same values, three motion fixes: the shadow sweep
 * is opacity-composited, the logo is a steady layer (no longer rides the
 * smallest scaling disc), and a short fade-in gate hides sub-150ms loader
 * flashes. role/progressbar + status announcement kept for accessibility.
 */
export function LoadingScreen({ label }: { label?: string }) {
  const { t } = useI18n();
  const text = label ?? t.loadingPreparing;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-background px-6">
      <div className="qp-ripple" role="progressbar" aria-label={text}>
        <div className="loader">
          <div className="box" />
          <div className="box" />
          <div className="box" />
          <div className="box" />
          <div className="box" />
          <div className="logo" aria-hidden="true">
            {/* Bowl-of-Hygieia emblem (master: public/brand-emblem.svg); theme-adaptive
                fills, accent dot is brand-fixed, eye knocks out to the theme background. */}
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="32 26 116 156" className="svg">
              <path d="M38 142C40 128 40 118 42 108C44 96 50 88 58 82C64 68 62 58 68 48C74 38 86 34 96 36C110 38 118 48 117 58C116 66 112 72 105 75"
                    fill="none" stroke="var(--foreground)" strokeWidth="10" strokeLinecap="round" />
              <path d="M109 66C114 70 113 78 108 84C104 88 98 90 95 86C93 83 95 80 98 78C102 74 104 70 104 66Z" fill="var(--foreground)" />
              <circle cx="106" cy="75" r="2.3" fill="var(--background)" />
              <circle cx="100" cy="98" r="4.5" fill="#8065B5" />
              <rect x="56" y="108" width="88" height="10" rx="5" fill="var(--foreground)" />
              <path d="M63 121C60 143 79 157 100 157C121 157 140 143 137 121Z" fill="var(--foreground)" />
              <path d="M93 160L89 170L111 170L107 160Z" fill="var(--foreground)" />
              <rect x="78" y="173" width="44" height="6" rx="3" fill="var(--foreground)" />
            </svg>
          </div>
        </div>
      </div>
      <p className="text-sm font-medium text-muted-foreground" role="status" aria-live="polite">
        {text}
      </p>
    </div>
  );
}
