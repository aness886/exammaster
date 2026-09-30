/**
 * Privacy-friendly, cookieless analytics (Plausible).
 *
 * Fully optional: without `VITE_PLAUSIBLE_DOMAIN` nothing loads and every call
 * is a no-op, so the app never breaks in dev or on a fresh deploy. No cookies,
 * no personal data, no consent banner required.
 */

declare global {
  interface Window {
    plausible?: (event: string, options?: { props?: Record<string, string | number> }) => void;
    __plausibleQueue?: unknown[];
  }
}

let loaded = false;

/** Injects the Plausible script once, if a domain is configured. */
export function initAnalytics(): void {
  if (loaded || typeof window === "undefined") return;
  const domain = import.meta.env.VITE_PLAUSIBLE_DOMAIN as string | undefined;
  if (!domain) return;
  loaded = true;

  // Queue events fired before the script finishes loading.
  window.__plausibleQueue = window.__plausibleQueue || [];
  const script = document.createElement("script");
  script.defer = true;
  script.dataset.domain = domain;
  script.src = "https://plausible.io/js/script.js";
  document.head.appendChild(script);
}

/** Records a custom event (e.g. "Exam Completed", "Pass Purchased"). */
export function track(event: string, props?: Record<string, string | number>): void {
  if (typeof window === "undefined") return;
  if (!import.meta.env.VITE_PLAUSIBLE_DOMAIN) return;
  if (window.plausible) window.plausible(event, props ? { props } : undefined);
  else window.__plausibleQueue?.push([event, { props }]);
}
