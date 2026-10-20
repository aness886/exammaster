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
    <div className="flex min-h-screen flex-col items-center justify-center gap-16 bg-background px-6">
      <div className="qp-ripple" role="progressbar" aria-label={text}>
        <div className="loader">
          <div className="box" />
          <div className="box" />
          <div className="box" />
          <div className="box" />
          <div className="box" />
          <div className="logo" aria-hidden="true">
            {/* Site-palette teal recolor of the user badge (masters:
                public/qp-loader-light.svg / public/qp-loader-dark.svg); fresh names
                also bust the immutable browser cache of the old emblem URLs. */}
            <img src="/qp-loader-light.svg" alt="" className="dark:hidden" />
            <img src="/qp-loader-dark.svg" alt="" className="hidden dark:block" />
          </div>
        </div>
      </div>
      <p className="text-sm font-medium text-muted-foreground" role="status" aria-live="polite">
        {text}
      </p>
    </div>
  );
}
