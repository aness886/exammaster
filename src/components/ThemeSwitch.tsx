import { useTheme } from "next-themes";
import { withViewTransition } from "@/components/ThemeProvider";
import { useI18n } from "@/i18n/i18n";
import { Switch } from "@/components/ui/switch";

/** Day/night toggle built on the site's own Switch primitive. */
export function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  const { t } = useI18n();
  const dark = resolvedTheme === "dark";

  return (
    <Switch
      checked={dark}
      onCheckedChange={(v) => withViewTransition(() => setTheme(v ? "dark" : "light"))}
      aria-label={t.theme}
    />
  );
}
