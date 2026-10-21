import { Check, Monitor, Moon, Sun, UserRound } from "lucide-react";
import { useTheme } from "next-themes";
import { withViewTransition } from "@/components/ThemeProvider";
import { AppShell, PageTitle } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/i18n/i18n";
import { useAuth } from "@/hooks/use-auth";
import { LANGS, LANG_LABELS, type Lang } from "@/i18n/dictionaries";

/** Where the student tunes theme, language and account basics. */
export default function Profile() {
  const { t, lang, setLang } = useI18n();
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();

  const themes = [
    { value: "light", label: t.themeLight, icon: Sun },
    { value: "dark", label: t.themeDark, icon: Moon },
    { value: "system", label: t.themeSystem, icon: Monitor },
  ] as const;

  return (
    <AppShell width="w-full" crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.profile }]}>
      <PageTitle icon={<UserRound className="size-5" />} title={t.profile} subtitle={t.profileTagline} />

      <p className="mt-2 text-xs text-muted-foreground">{user?.email}</p>

      <Card className="card-lift mt-5 py-0">
        <CardContent className="py-0">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <Sun className="size-4 text-muted-foreground" />
              {t.theme}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {themes.map((option) => (
                <Button
                  key={option.value}
                  variant={theme === option.value ? "secondary" : "outline"}
                  size="sm"
                  className="gap-1.5"
                  aria-pressed={theme === option.value}
                  onClick={() => withViewTransition(() => setTheme(option.value))}
                >
                  <option.icon className="size-3.5" />
                  {option.label}
                  {theme === option.value && <Check className="size-3.5 text-primary" strokeWidth={3} />}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-bold">{LANG_LABELS[lang].short}</span>
              {t.language}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {LANGS.map((code: Lang) => (
                <Button
                  key={code}
                  variant={lang === code ? "secondary" : "outline"}
                  size="sm"
                  className="gap-1.5"
                  aria-pressed={lang === code}
                  onClick={() => setLang(code)}
                >
                  {LANG_LABELS[code].native}
                  {lang === code && <Check className="size-3.5 text-primary" strokeWidth={3} />}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
