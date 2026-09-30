/**
 * Error monitoring (Sentry).
 *
 * Optional: without `VITE_SENTRY_DSN` the SDK is never initialised, so there
 * is no network traffic and no behaviour change. The existing root error
 * boundary in main.tsx reports through `captureError`.
 */

import * as Sentry from "@sentry/react";

let initialised = false;

export function initMonitoring(): void {
  if (initialised || typeof window === "undefined") return;
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
  if (!dsn) return;
  initialised = true;

  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    // Sample a fraction of normal traces; keep all errors.
    tracesSampleRate: 0.1,
    // Default is PII-off; keep it explicit that we never attach user data.
    ignoreErrors: [
      "ResizeObserver loop limit exceeded",
      "ResizeObserver loop completed with undelivered notifications",
      // Convex websocket churn in preview/dev tabs.
      "WebSocket is closed before the connection is established",
    ],
  });
}

/** Report a caught error. Safe to call when monitoring is disabled. */
export function captureError(err: unknown, context?: Record<string, unknown>): void {
  if (!initialised) {
    if (import.meta.env.DEV) console.error("[monitoring]", err, context ?? {});
    return;
  }
  Sentry.captureException(err, context ? { extra: context } : undefined);
}
