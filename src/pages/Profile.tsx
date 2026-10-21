import { useState } from "react";
import { Check, ChartNoAxesCombined, Palette, Sun, UserRound } from "lucide-react";
import { useQuery } from "convex/react";
import { Link } from "react-router";
import { api } from "@/convex/_generated/api";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { withViewTransition } from "@/components/ThemeProvider";
import { AppShell, PageTitle } from "@/components/AppShell";
import { StudentStatsView } from "@/components/StatsPanels";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, EmptyShelfArt } from "@/components/Illustrations";
import { useI18n } from "@/i18n/i18n";
import { useAuth } from "@/hooks/use-auth";
import { LANGS, LANG_LABELS, type Lang } from "@/i18n/dictionaries";

/** Palette choices mirror the token overrides in index.css (html[data-theme]). */
const PALETTES = [
  { id: "violet", deep: "#171B46", mid: "#6254C7", soft: "#A69AF5", key: "paletteViolet" },
  { id: "teal", deep: "#123B40", mid: "#16877D", soft: "#8BD8C7", key: "paletteTeal" },
  { id: "blue", deep: "#173A70", mid: "#3678D4", soft: "#8EC5FF", key: "paletteBlue" },
  { id: "emerald", deep: "#15372D", mid: "#16865D", soft: "#82D5AC", key: "paletteEmerald" },
  { id: "indigo", deep: "#29264B", mid: "#6256A5", soft: "#D7B982", key: "paletteIndigo" },
] as const;

/** Where the student tunes theme, language and account basics. */
export default function Profile() {
  const { t, lang, setLang } = useI18n();
  const { user } = useAuth();
  const stats = useQuery(api.stats.getMyStats);
  const [palette, setPalette] = useState<string>(() => document.documentElement.dataset.theme || "");
  const applyPalette = (id: string) => {
    if (id) {
      document.documentElement.dataset.theme = id;
      localStorage.setItem("palette", id);
    } else {
      document.documentElement.removeAttribute("data-theme");
      localStorage.removeItem("palette");
    }
    setPalette(id);
  };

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
            <ThemeSwitch />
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

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <Palette className="size-4 text-muted-foreground" />
              {t.customization}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                variant={palette === "" ? "secondary" : "outline"}
                size="sm"
                className="gap-1.5"
                aria-pressed={palette === ""}
                onClick={() => withViewTransition(() => applyPalette(""))}
              >
                {t.defaultPalette}
                {palette === "" && <Check className="size-3.5 text-primary" strokeWidth={3} />}
              </Button>
              {PALETTES.map((p) => (
                <Button
                  key={p.id}
                  variant={palette === p.id ? "secondary" : "outline"}
                  size="sm"
                  className="gap-1.5"
                  aria-pressed={palette === p.id}
                  onClick={() => withViewTransition(() => applyPalette(p.id))}
                >
                  <span
                    className="h-4 w-8 rounded-sm"
                    style={{ background: `linear-gradient(90deg, ${p.deep} 0% 33.33%, ${p.mid} 33.33% 66.66%, ${p.soft} 66.66% 100%)` }}
                    aria-hidden
                  />
                  {t[p.key]}
                  {palette === p.id && <Check className="size-3.5 text-primary" strokeWidth={3} />}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* My stats — moved here from the standalone /stats page (redirects to /profile now). */}
      <div className="mt-8 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        <ChartNoAxesCombined className="size-4" />
        {t.myStats}
      </div>
      {stats === undefined ? (
        <div className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      ) : stats === null ? (
        <div className="mt-3">
          <EmptyState
            art={<EmptyShelfArt className="w-full" />}
            title={t.myStats}
            body={t.myStatsBody}
            action={
              <Button asChild>
                <Link to="/dashboard">{t.dashboardShort}</Link>
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-3">
          <StudentStatsView data={stats} />
        </div>
      )}
    </AppShell>
  );
}
