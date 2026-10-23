import { useEffect, useState } from "react";
import { Check, Hourglass, KeyRound, LogIn, LogOut, Palette, Presentation, ShieldCheck, Sparkles, Sun, Ticket, Timer, Trash2, Type, UserRound, Eye, EyeOff } from "lucide-react";
import { useQuery, useMutation } from "convex/react";
import { toast } from "sonner";
import { useLocation } from "react-router";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Link } from "react-router";
import { api } from "@/convex/_generated/api";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { themeTransition } from "@/lib/theme-transition";
import { AppShell, PageTitle } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
  const prefs = useQuery(api.study.getPrefs);
  const setPrefs = useMutation(api.study.setPrefs);
  const saveName = useMutation(api.study.setDisplayName);
  const access = useAccess();
  // Privacy and security card state.
  const { pathname } = useLocation();
  const isHome = pathname === "/" || pathname === "/dashboard";
  const privacy = useQuery(api.privacy.me);
  const deleteAccount = useMutation(api.privacy.deleteMyAccount);
  const changePassword = useMutation(api.privacy.changePassword);
  const badgesPublic = useQuery(api.gamification.getBadgesPublic);
  const setBadgesPublic = useMutation(api.gamification.setBadgesPublic);
  const [delOpen, setDelOpen] = useState(false);
  // Password change dialog state.
  const [pwOpen, setPwOpen] = useState(false);
  const [pwCurrent, setPwCurrent] = useState("");
  const [pwNew, setPwNew] = useState("");
  const [pwMsg, setPwMsg] = useState<string | null>(null);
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
    themeTransition(() => {
      if (id) {
        document.documentElement.dataset.theme = id;
        localStorage.setItem("palette", id);
      } else {
        document.documentElement.removeAttribute("data-theme");
        localStorage.removeItem("palette");
      }
    });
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
  // `access.accessUntil` covers legacy all-years grants only; active year-passes
  // are in `access.passes`. Use the soonest expiry across all live passes.
  const daysLeft = (() => {
    if (access.isAdmin) return null;
    const soonest = Math.min(...access.passes.map((p) => p.accessUntil));
    if (!Number.isFinite(soonest)) return null;
    const d = Math.ceil((soonest - Date.now()) / 86_400_000);
    return d > 0 ? d : 0;
  })();

  // The user row can finish loading after mount — fill the name input once.
  useEffect(() => {
    if (user?.name && !nameInput) setNameInput(user.name);
  }, [user?.name, nameInput]);

  return (
    <AppShell width="w-full" crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.profile }]}>
      <div className="relative mb-8 overflow-hidden rounded-2xl bg-muted p-6 sm:p-8">
        <div className="absolute inset-0 z-0 bg-[image:var(--gradient-primary)] opacity-5" />
        <div className="relative z-10 flex flex-wrap items-center gap-6">
          <div className="flex size-20 items-center justify-center rounded-full bg-background shadow-sm">
            <UserRound className="size-10 text-muted-foreground" />
          </div>
          <div className="flex-1">
            <PageTitle title={t.profile} subtitle={t.profileTagline} />
            <p className="mt-1 text-sm text-muted-foreground">{user?.email}</p>
          </div>
        </div>
      </div>


      {/* Theme, language, palette, font size, landing page */}
      <Card className="card-lift mt-5 py-0">
        <CardContent className="py-0">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="text-sm font-medium">
              <div className="flex items-center gap-2.5">
                <Palette className="size-4 text-muted-foreground" />
                {t.customizationHeader}
              </div>
              <p className="mt-0.5 text-xs font-normal text-muted-foreground">{t.customizationSub}</p>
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
                {t.myDefaultsHeader}
              </div>
              <p className="mt-0.5 text-xs font-normal text-muted-foreground">{t.myDefaultsSub}</p>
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
          {isHome && (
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
          )}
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
            <div className="text-sm font-medium">
              <div className="flex items-center gap-2.5">
                <UserRound className="size-4 text-muted-foreground" />
                {t.accountHeader}
              </div>
              <p className="mt-0.5 text-xs font-normal text-muted-foreground">{t.accountSub}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <UserRound className="size-4 text-muted-foreground" />
              {t.nameEdit}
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
              ) : daysLeft !== null ? (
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

      {/* Privacy and security: sign-in method, data export, account deletion. */}
      <Card className="card-lift mt-5 py-0">
        <CardContent className="py-0">
          <div className="px-5 py-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="size-4 text-muted-foreground" />
              {t.privacy}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{t.privacyBody}</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <KeyRound className="size-4 text-muted-foreground" />
              {t.signedInAs}
            </div>
            <div className="text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  {privacy?.provider === "google"
                    ? t.accountProviderGoogle
                    : privacy?.provider === "email"
                      ? t.accountProviderEmail
                      : privacy?.provider === "guest"
                        ? t.accountProviderGuest
                        : "…"}
                </span>
                {privacy?.email && (
                  <span className="text-xs text-muted-foreground">{privacy.email}</span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{t.privacyNoPassword}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <KeyRound className="size-4 text-muted-foreground" />
              {t.privacyChangePassword}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPwOpen(true)}>
              {t.privacyChangePasswordGo}
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <Sparkles className="size-4 text-muted-foreground" />
              {t.privacyBadges}
            </div>
            <Button
              variant={badgesPublic ? "default" : "outline"}
              size="sm"
              onClick={() => void setBadgesPublic({ public: !(badgesPublic ?? false) })}
            >
              {badgesPublic ? t.privacyBadgesOn : t.privacyBadgesOff}
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <Trash2 className="size-4 text-muted-foreground" />
              {t.privacyDelete}
            </div>
            <Button variant="outline" size="sm" onClick={() => setDelOpen(true)}>
              {t.privacyDeleteGo}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Deleting an account wipes every user row server-side and signs out. */}
      <AlertDialog open={delOpen} onOpenChange={setDelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.privacyDeleteTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.privacyDeleteBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.privacyKeep}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                setDelOpen(false);
                void deleteAccount().then(() => {
                  toast.success(t.privacyDeleteDone);
                  void signOut();
                });
              }}
            >
              {t.privacyDeleteGo}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Password change: gate the mutation; report success or error via toast/state. */}
      <AlertDialog open={pwOpen} onOpenChange={(open) => {
        setPwOpen(open);
        if (!open) { pwMsg && toast.dismiss(pwMsg); setPwMsg(""); setPwCurrent(""); setPwNew(""); }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.privacyChangePasswordTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.privacyChangePasswordBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-sm leading-none">{t.privacyChangePasswordCurrent}</label>
              <Input
                type="password"
                value={pwCurrent}
                onChange={(e) => setPwCurrent(e.target.value)}
                placeholder={t.privacyChangePasswordCurrent}
                className="mt-1.5"
                onKeyDown={(e) => e.key === "Enter" && pwCurrent && pwNew && void changePassword({ currentPassword: pwCurrent, newPassword: pwNew })}
              />
            </div>
            <div>
              <label className="text-sm leading-none">{t.privacyChangePasswordNew}</label>
              <Input
                type="password"
                value={pwNew}
                onChange={(e) => setPwNew(e.target.value)}
                placeholder={t.privacyChangePasswordNew}
                className="mt-1.5"
                onKeyDown={(e) => e.key === "Enter" && pwCurrent && pwNew && void changePassword({ currentPassword: pwCurrent, newPassword: pwNew })}
              />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.privacyKeep}</AlertDialogCancel>
            <AlertDialogAction
              disabled={!pwCurrent || !pwNew}
              onClick={() => void changePassword({ currentPassword: pwCurrent, newPassword: pwNew })}
            >
              {t.privacyChangePasswordGo}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
