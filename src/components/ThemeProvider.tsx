import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

/**
 * Class-based theming on <html> (`.dark`), matching the token blocks in
 * index.css. `system` follows the OS preference; the inline script in
 * index.html applies the stored choice before first paint to avoid a flash.
 * `disableTransitionOnChange` keeps the DOM change instant so the View
 * Transition snapshot captures the final state, not mid-fade colors.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}

/**
 * Cross-fade the whole page on theme change via the View Transitions API
 * (single uniform snapshot fade — no per-element muddiness). Falls back to
 * an instant swap where unsupported or for reduced-motion users.
 */
export function withViewTransition(apply: () => void) {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => void;
  };
  if (
    doc.startViewTransition &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    doc.startViewTransition(apply);
  } else {
    apply();
  }
}
