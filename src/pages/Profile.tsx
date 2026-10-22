import { useEffect, useState } from "react";
import {
  Check,
  ChartNoAxesCombined,
  Hourglass,
  LogIn,
  LogOut,
  Palette,
  Presentation,
  Sparkles,
  Sun,
  Ticket,
  Timer,
  Type,
  UserRound,
} from "lucide-react";
import { useMutation, useQuery } from "convex/react";
import { Link } from "react-router";
import { api } from "@/convex/_generated/api";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { AppShell, PageTitle } from "@/components/AppShell";
import { StudentStatsView } from "@/components/StatsPanels";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, EmptyShelfArt } from "@/components/Illustrations";
import { interpolate, useI18n } from "@/i18n/i18n";
import { useAuth } from "@/hooks/use-auth";
import { useAccess } from "@/hooks/use-access";
import { LANGS, LANG_LABELS, type Lang } from "@/i18n/dictionaries";

/** Where the student picks their landing screen after sign-in. */
const START_PAGES: { id: "dashboard" | "profile" }[] = [
  { id: "dashboard" },
  { id: "profile" },
];

/** Root font-size scale steps — percent strings applied to <html>. */
const FONT_SCALES = [
  { label: "textSizeSmall", value: "87.5%" },
  { label: "textSizeNormal", value: "" },
  { label: "textSizeLarge", value: "112.5%" },
  { label: "textSizeXl", value: "125%" },
] as const;

/** Palette choices mirror the token overrides in index.css (html[data-theme]). */
const PALETTES = [
  { id: "violet", deep: "#4C1D95", mid: "#8B5CF6", soft: "#A78BFA", key: "paletteViolet" },
  { id: "blue", deep: "#1E40AF", mid: "#3B82F6", soft: "#60A5FA", key: "paletteBlue" },
  { id: "emerald", deep: "#064E3B", mid: "#10B981", soft: "#34D399", key: "paletteEmerald" },
  { id: "rose", deep: "#881337", mid: "#F43F5E", soft: "#FB7185", key: "paletteRose" },
  { id: "amber", deep: "#78350F", mid: "#F59E0B", soft: "#FBBF24", key: "paletteAmber" },
] as const;

/** Where the student tunes theme, language and account basics. */
export default function Profile() {
  const { t, lang, setLang } = useI18n();
  const { user, signOut } = useAuth();
  const stats = useQuery(api.stats.getMyStats);
  const prefs = useQuery(api.study.getPrefs);
  const setPrefs = useMutation(api.study.setPrefs);
  const saveName = useMutation(api.study.setDisplayName);
  const access = useAccess();
  const [palette, setPalette] = useState<string>(() => document.documentElement.dataset.theme || "");
  const [fontScale, setFontScale] = useState(() => document.documentElement.style.fontSize || "");
  const [nameInput, setNameInput] = useState(() => user?.name ?? "");
  const [mins, setMins] = useState("");

  // Keep the minutes input in step with the saved default once it loads.
  useEffect(() => {
    if (typeof prefs?.examMinutes === "number") setMins(String(prefs.examMinutes));
  }, [prefs?.examMinutes]);

  // The dialog's own defaults stand when a choice is unset.
  const effView = prefs?.examView ?? "slide";
  const effClock = prefs?.examClock ?? "stopwatch";
  const effFeedback = prefs?.examFeedback ?? "end";
  const effStart = prefs?.startPage ?? "dashboard";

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

  // Text size scales the whole UI through the root font-size (rem-based).
  const applyFontScale = (size: string) => {
    if (size) {
      document.documentElement.style.fontSize = size;
      localStorage.setItem("fontScale", size);
    } else {
      document.documentElement.style.removeProperty("font-size");
      localStorage.removeItem("fontScale");
    }
    setFontScale(size);
  };

  const submitName = () => {
    const trimmed = nameInput.trim();
    if (trimmed.length > 0 && trimmed.length <= 60) void saveName({ name: trimmed });
  };

  const saveMins = () => {
    const parsed = Math.round(Number(mins.replace(/\D/g, "")));
    if (Number.isFinite(parsed) && parsed > 0) {
      void setPrefs({ examMinutes: Math.min(600, parsed) });
    }
  };

  const choice = (active: boolean) => (active ? "secondary" : "outline");
  const check = (active: boolean) =>
    active ? <Check className="size-3.5 text-primary" strokeWidth={3} /> : null;

  // Lifted pass validity: whole days until the live pass runs out.
  const daysLeft = access.accessUntil
    ? Math.ceil((access.accessUntil - Date.now()) / 86_400_000)
    : 0;

  // The user row can finish loading after mount — fill the name input once.
  useEffect(() => {
    if (user?.name && !nameInput) setNameInput(user.name);
  }, [user?.name, nameInput]);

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
                onClick={() => applyPalette("")}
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
                  onClick={() => applyPalette(p.id)}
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

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <Type className="size-4 text-muted-foreground" />
              {t.textSize}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FONT_SCALES.map((s) => (
                <Button
                  key={s.label}
                  variant={fontScale === s.value ? "secondary" : "outline"}
                  size="sm"
                  aria-pressed={fontScale === s.value}
                  onClick={() => applyFontScale(s.value)}
                >
                  {t[s.label]}
                  {fontScale === s.value && <Check className="size-3.5 text-primary" strokeWidth={3} />}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <LogIn className="size-4 text-muted-foreground" />
              {t.startPage}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {START_PAGES.map((p) => (
                <Button
                  key={p.id}
                  variant={effStart === p.id ? "secondary" : "outline"}
                  size="sm"
                  aria-pressed={effStart === p.id}
                  onClick={() => void setPrefs({ startPage: p.id })}
                >
                  {p.id === "dashboard" ? t.dashboardShort : t.profile}
                  {effStart === p.id && <Check className="size-3.5 text-primary" strokeWidth={3} />}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* My exam defaults — the student's own seeds for every start dialog. */}
      <Card className="card-lift mt-5 py-0">
        <CardContent className="py-0">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="text-sm font-medium">
              <div className="flex items-center gap-2.5">
                <Presentation className="size-4 text-muted-foreground" />
                {t.myDefaults}
              </div>
              <p className="mt-0.5 text-xs font-normal text-muted-foreground">{t.myDefaultsBody}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                variant={choice(effView === "slide")}
                size="sm"
                aria-pressed={effView === "slide"}
                onClick={() => void setPrefs({ examView: "slide" })}
              >
                {t.setupViewSlide}
                {check(effView === "slide")}
              </Button>
              <Button
                variant={choice(effView === "list")}
                size="sm"
                aria-pressed={effView === "list"}
                onClick={() => void setPrefs({ examView: "list" })}
              >
                {t.setupViewList}
                {check(effView === "list")}
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <Timer className="size-4 text-muted-foreground" />
              {t.setupTime}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                variant={choice(effClock === "countdown")}
                size="sm"
                aria-pressed={effClock === "countdown"}
                onClick={() => void setPrefs({ examClock: "countdown" })}
              >
                {t.setupClockCountdown}
                {check(effClock === "countdown")}
              </Button>
              <Button
                variant={choice(effClock === "stopwatch")}
                size="sm"
                aria-pressed={effClock === "stopwatch"}
                onClick={() => void setPrefs({ examClock: "stopwatch" })}
              >
                {t.setupClockStopwatch}
                {check(effClock === "stopwatch")}
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <Sparkles className="size-4 text-muted-foreground" />
              {t.setupFeedback}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                variant={choice(effFeedback === "instant")}
                size="sm"
                aria-pressed={effFeedback === "instant"}
                onClick={() => void setPrefs({ examFeedback: "instant" })}
              >
                {t.setupFeedbackInstant}
                {check(effFeedback === "instant")}
              </Button>
              <Button
                variant={choice(effFeedback === "end")}
                size="sm"
                aria-pressed={effFeedback === "end"}
                onClick={() => void setPrefs({ examFeedback: "end" })}
              >
                {t.setupFeedbackEnd}
                {check(effFeedback === "end")}
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <Hourglass className="size-4 text-muted-foreground" />
              {t.setupMinutes}
            </div>
            <Input
              value={mins}
              onChange={(e) => setMins(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && saveMins()}
              onBlur={saveMins}
              inputMode="numeric"
              placeholder="30"
              className="w-20"
              aria-label={t.setupMinutes}
            />
          </div>
        </CardContent>
      </Card>

      {/* Account: display name, pass status, billing history, sign-out. */}
      <Card className="card-lift mt-5 py-0">
        <CardContent className="py-0">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <UserRound className="size-4 text-muted-foreground" />
              {t.myName}
            </div>
            <div className="flex gap-2">
              <Input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitName()}
                maxLength={60}
                placeholder={user?.name ?? user?.email ?? ""}
                className="w-44 sm:w-56"
                aria-label={t.myName}
              />
              <Button variant="outline" size="sm" onClick={submitName}>
                {t.nameSave}
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <Ticket className="size-4 text-muted-foreground" />
              {t.passAndAccount}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {access.isAdmin ? (
                <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-bold">{t.passActive}</span>
              ) : access.accessUntil ? (
                <>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-bold">{t.passActive}</span>
                  <span className="text-xs text-muted-foreground">
                    {interpolate(t.passDaysLeft, { n: daysLeft })}
                  </span>
                </>
              ) : (
                <span className="text-xs text-muted-foreground">{t.passNone}</span>
              )}
              <Button asChild variant="outline" size="sm">
                <Link to="/billing">{t.paymentHistory}</Link>
              </Button>
              {!access.hasAccess && !access.isAdmin && (
                <Button asChild size="sm">
                  <Link to="/pricing">{t.buySemesterPass}</Link>
                </Button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <LogOut className="size-4 text-muted-foreground" />
              {t.signOut}
            </div>
            <Button variant="outline" size="sm" onClick={() => void signOut()}>
              {t.signOut}
            </Button>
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
