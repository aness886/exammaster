import type { ReactNode } from "react";

/**
 * The site is always dark (Vercel.com style). No theme switching.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
