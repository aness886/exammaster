import { ThemeProvider as NextThemesProvider } from "next-themes";
import { flushSync } from "react-dom";
import type { ReactNode } from "react";

/**
 * Class-based theming on <html> (`.dark`), matching the token blocks in
 * index.css. `system` follows the OS preference; the inline script in
 * index.html applies the stored choice before first paint to avoid a flash.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
    >
      {children}
    </NextThemesProvider>
  );
}

/**
 * Cross-fade the whole page on theme change via the View Transitions API
 * (single uniform snapshot fade — no per-element muddiness). flushSync is
 * required inside the capture callback: next-themes applies the <html>
 * class in an effect after commit, so without it the UA snapshots "new"
 * before the DOM changes and the swap reads as a frozen hitch. Falls back
 * to an instant swap where unsupported or for reduced-motion users.
 */
export function withViewTransition(apply: () => void) {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => void;
  };
  if (
    doc.startViewTransition &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    doc.startViewTransition(() => {
      flushSync(apply);
    });
  } else {
    apply();
  }
}
