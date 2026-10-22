import { useTheme } from "next-themes";
import { withViewTransition } from "@/components/ThemeProvider";
import { useI18n } from "@/i18n/i18n";

/** Animated day/night switch (Uiverse.io by Galahhad); styles live in index.css. */
export function ThemeSwitch({ className = "" }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const { t } = useI18n();
  const dark = resolvedTheme === "dark";

  return (
    <label className={"theme-switch inline-block " + className}>
      <input
        type="checkbox"
        className="theme-switch__checkbox"
        checked={dark}
        onChange={() => withViewTransition(() => setTheme(dark ? "light" : "dark"))}
        aria-label={t.theme}
      />
      <div className="theme-switch__container">
        <div className="theme-switch__circle-container" />
        <div className="theme-switch__sun-moon-container">
          <div className="theme-switch__moon">
            <div className="theme-switch__spot" />
            <div className="theme-switch__spot" />
            <div className="theme-switch__spot" />
          </div>
        </div>
        <div className="theme-switch__clouds" />
        {/* The pasted CSS only styles the stars container; simple star field fills it. */}
        <svg className="theme-switch__stars-container" viewBox="0 0 88 40" preserveAspectRatio="xMinYMid" aria-hidden="true">
          <circle cx="10" cy="14" r="2" fill="currentColor" />
          <circle cx="34" cy="6" r="1.5" fill="currentColor" />
          <circle cx="56" cy="20" r="2" fill="currentColor" />
          <circle cx="78" cy="9" r="1.5" fill="currentColor" />
        </svg>
      </div>
    </label>
  );
}
