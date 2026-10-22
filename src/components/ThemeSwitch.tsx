import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { withViewTransition } from "@/components/ThemeProvider";
import { useI18n } from "@/i18n/i18n";
import { Switch } from "@/components/ui/switch";

/** Day/night toggle built on the site's own Switch primitive, with sun/moon hints in the track. */
export function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  const { t } = useI18n();
  const dark = resolvedTheme === "dark";

  return (
    <span className="relative inline-flex">
      {/* Track-end icons under the knob: sun on the right (visible in light mode), moon on the left (visible in dark mode). */}
      <Sun className="pointer-events-none absolute right-[3px] top-1/2 size-2.5 -translate-y-1/2 text-foreground/60" />
      <Moon className="pointer-events-none absolute left-[3px] top-1/2 size-2.5 -translate-y-1/2 text-foreground/60" />
      <Switch
        className="relative"
        checked={dark}
        onCheckedChange={(v) => withViewTransition(() => setTheme(v ? "dark" : "light"))}
        aria-label={t.theme}
      />
    </span>
  );
}
