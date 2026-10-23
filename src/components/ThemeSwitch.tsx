import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useI18n } from "@/i18n/i18n";
import { Switch } from "@/components/ui/switch";
import { themeTransition } from "@/lib/theme-transition";

/** Day/night toggle built on the site's own Switch primitive. */
export function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  const { t } = useI18n();
  const dark = resolvedTheme === "dark";
  // Optimistic knob: flip instantly so clicks never wait on the deferred cross-fade.
  const [checked, setChecked] = useState(dark);
  useEffect(() => setChecked(dark), [dark]);

  return (
    <Switch
      checked={checked}
      onCheckedChange={(v) => {
        setChecked(v);
        themeTransition(() => setTheme(v ? "dark" : "light"));
      }}
      aria-label={t.theme}
    >
      {/* Icons ride the knob; the thumb keeps its own view-transition group so the page cross-fade never masks the slide. */}
      <Sun className="pointer-events-none absolute left-1/2 top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 text-foreground/70 dark:hidden" />
      <Moon className="pointer-events-none absolute left-1/2 top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 text-background hidden dark:block" />
    </Switch>
  );
}
