import { useMutation, useQuery } from "convex/react";
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScoreRing } from "@/components/ScoreRing";
import { AppShell, PageTitle } from "@/components/AppShell";
import { EmptyShelfArt, EmptyState } from "@/components/Illustrations";
import { ProgressBoard } from "@/components/ProgressBoard";
import { useI18n, interpolate } from "@/i18n/i18n";
import { useAuth } from "@/hooks/use-auth";
import { useAccess } from "@/hooks/use-access";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  CircleX,
  Clock,
  FlaskConical,
  GraduationCap,
  Lock,
  Plus,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import {
  BookmarkIcon,
  CardsIcon,
  TargetIcon,
} from "@/components/icons";

/** Animate numbers counting up for dashboard stats. */
function AnimatedNumber({ value, duration = 800 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let start: number;
    let raf: number;
    const step = (ts: number) => {
      if (!start) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      setDisplay(Math.floor(progress * value));
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span ref={ref}>{display}</span>;
}

/** A premium glass stat card with icon, value, and label. */
function StatCard({
  icon: Icon,
  value,
  label,
  accent = "primary",
}: {
  icon: React.ComponentType<{ className?: string }>;
  value: number;
  label: string;
  accent?: string;
}) {
  const colorMap: Record<string, string> = {
    primary: "from-primary/20 to-primary/5 text-primary",
    teal: "from-teal-400/20 to-cyan-400/5 text-teal-500",
    amber: "from-amber-400/20 to-orange-400/5 text-amber-500",
    rose: "from-rose-400/20 to-pink-400/5 text-rose-500",
  };
  return (
    <div className="card-lift rounded-[var(--radius)] border border-border bg-card p-4">
      <div className={`mb-2 inline-flex size-9 items-center justify-center rounded-md ${colorMap[accent] || colorMap.primary}`}>
        <Icon className="size-5" />
      </div>
      <div className="text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

/**
  * The signed-in home screen: every university year with its lock state, each
  * leading into /year/:yearId and from there into /module/:moduleId.
  */
export default function Dashboard() {
  const { t, locale } = useI18n();
  const access = useAccess();
  const { isAdmin } = access;
  const tiers = useQuery(api.payments.getPricingTiers);
  const { user } = useAuth();
  const years = useQuery(api.quality.listYears);
  const attempts = useQuery(api.quality.listMyAttempts);
  const createYear = useMutation(api.quality.createYear);

  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  const submitAdd = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      await createYear({ title: title.trim() });
      toast.success(t.yearAdded);
      setTitle("");
      setAddOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const addYearButton = (
    <Button size="sm" className="gap-2 bg-primary text-primary-foreground hover:opacity-90">
      <Plus className="size-4" />
      {t.addYear}
    </Button>
  );

  const firstName = user?.name?.trim().split(/\s+/)[0] || t.guest;
  const lastAttempt = attempts?.[0];
  // Last exam score display
  const lastScore = lastAttempt
    ? (lastAttempt.earnedPoints && lastAttempt.totalPoints
        ? Math.round((lastAttempt.earnedPoints / lastAttempt.totalPoints) * 100)
        : Math.max(0, Math.min(100, Math.round(lastAttempt.score ?? 0))))
    : null;
  const lastScoreRaw = lastAttempt
    ? `${Number((lastAttempt.earnedPoints ?? lastAttempt.score ?? 0).toFixed(1))}/${lastAttempt.totalPoints ?? 20}`
    : null;
  const continueTo = lastAttempt
    ? lastAttempt.examId
      ? `/exam/${lastAttempt.examId}`
      : lastAttempt.status === "in_progress"
        ? `/take/mock/${lastAttempt._id}`
        : null
    : null;

  // Derived stats
  const totalAttempts = attempts?.length ?? 0;
  const completedAttempts = attempts?.filter((a) => a.submittedAt)?.length ?? 0;
  const avgScore = completedAttempts > 0
    ? Math.round((attempts!.filter((a) => a.submittedAt).reduce((s, a) => s + (a.score ?? 0), 0) / completedAttempts) * 10) / 10
    : 0;
  const streak = 0; // would need backend stat — placeholder

  // Whether the student already completed an exam today (drives the nudge).
  const todayMs = new Date().setHours(0, 0, 0, 0);
  const practisedToday =
    (attempts ?? []).some((a) => a.submittedAt && a.submittedAt >= todayMs) || false;

  return (
    <AppShell width="w-full" crumbs={[{ label: t.dashboardShort }]}>
      {/* Animated gradient background orbs */}

      {/* Premium welcome section */}
      <section className="relative mt-2 mb-6 overflow-hidden rounded-[var(--radius)] border border-border bg-card p-6 sm:p-8">
        
        <div className="relative flex items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <Sparkles className="size-4 text-amber-400" />
              <span className="text-xs font-semibold uppercase tracking-widest text-primary/80">Welcome back</span>
            </div>
            <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">
              {interpolate(t.dashboardWelcome, { name: firstName })}
            </h1>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">{t.dashboardMotivation}</p>
            {continueTo && (
              <Button asChild className="mt-5 gap-2 bg-foreground text-background shadow-lg hover:bg-foreground/90">
                <Link to={continueTo}>
                  {t.continueLearning}
                  <ArrowRight className="size-4 rtl:rotate-180" />
                </Link>
              </Button>
            )}
          </div>
          {/* Light/dark quiz art (public/qp2-hero-*); blend mode melts the PNG's
              own baked backdrop into the card colour. */}
          <div className="hidden w-40 shrink-0 sm:block dark:bg-black">
            <img src="/qp2-hero-light.png" alt="" className="w-full mix-blend-multiply dark:hidden" />
            <img src="/qp2-hero-dark.png" alt="" className="hidden w-full mix-blend-screen dark:block" />
          </div>
        </div>
      </section>

      {/* Pass upsell for users without any pass yet */}
      {!access.hasAccess && (
        <section className="mt-2 mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius)] border border-primary/30 bg-card p-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-amber-400" />
              <span className="text-sm font-semibold">{t.passBannerTitle}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {interpolate(t.daysOfAccess, { n: String(tiers?.passDays ?? 90) })}
            </p>
          </div>
          <Button asChild className="gap-2 bg-foreground text-background shadow-lg hover:bg-foreground/90">
            <Link to="/pricing">
              {interpolate(t.buyPassPrice, { n: String(tiers?.yearPrice ?? 350) })}
              <ArrowRight className="size-4 rtl:rotate-180" />
            </Link>
          </Button>
        </section>
      )}

      {/* Stats row */}
      {totalAttempts > 0 && (
        <div className="mt-4 mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={FlaskConical} value={totalAttempts} label={t.statAttempts} accent="primary" />
          <StatCard icon={Target} value={avgScore} label={t.accuracy} accent="teal" />
          <StatCard icon={Trophy} value={completedAttempts} label="Completed" accent="amber" />
          <StatCard icon={Clock} value={streak} label={t.dayStreak.replace("{n}", String(streak))} accent="rose" />
        </div>
      )}

      {/* Last exam result */}
      {lastScore !== null && (
        <div className="mt-4 mb-6">
          <Card className="card-lift">
            <CardContent className="p-5">
              <div className="flex items-center gap-5">
                <ScoreRing value={lastScore} size={96} stroke={10}>
                  <div className="text-center">
                    <div className="text-lg font-bold leading-none">{lastScore}%</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">{lastScoreRaw}</div>
                  </div>
                </ScoreRing>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <FlaskConical className="size-4 text-primary" />
                    {t.lastExam}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-1">
                    {lastAttempt?.examId ? `Exam #${lastAttempt._id.slice(-6)}` : "Latest attempt"}
                  </p>
                  <Button asChild variant="ghost" size="sm" className="mt-2 h-7 gap-1 text-xs">
                    <Link to={lastAttempt ? `/result/${lastAttempt._id}` : "#"}>
                      {t.seeResults}
                      <ChevronRight className="size-3 rtl:rotate-180" />
                    </Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Years grid with premium cards */}
      <PageTitle
        icon={<GraduationCap className="size-5 text-primary" />}
        title={t.yearsTitle}
        subtitle={t.pickYear}
        actions={isAdmin ? addYearButton : null}
      />

      {years === undefined ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
      ) : !years || years.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            art={<EmptyShelfArt className="w-full" />}
            title={t.emptyYearsTitle}
            body={t.noYearsYet}
            action={isAdmin ? addYearButton : undefined}
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {years.map((y) => {
            const locked = y.locked && !isAdmin;
            return (
              <Link key={y._id} to={`/year/${y._id}`} className="group block h-full">
                <div className="card-lift relative h-full overflow-hidden rounded-[var(--radius)] border border-border bg-card">
                  {/* gradient accent bar */}
                  
                  <CardContent className="flex h-full flex-col gap-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-base font-semibold leading-snug transition-colors group-hover:text-primary">
                        {y.title}
                      </h2>
                      {locked ? (
                        <Lock className="size-4 shrink-0 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {interpolate(t.modulesCount, { n: y.moduleCount })}
                    </p>
                    {locked && (
                      <div className="flex w-full items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {t.yearLocked}
                        </Badge>
                        <Link
                          to={`/pricing?year=${y._id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="ms-auto inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs font-semibold text-primary hover:underline"
                        >
                          {t.buyPass}
                          <ArrowRight className="size-3 rtl:rotate-180" />
                        </Link>
                      </div>
                    )}
                  </CardContent>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Quick actions with premium styling */}
      <section aria-label={t.quickActions} className="mt-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {t.quickActions}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { to: "/flashcards", label: t.flashcards, icon: CardsIcon, accent: "from-primary/20 to-violet-500/10" },
            { to: "/missed", label: t.missedNav, icon: TargetIcon, accent: "from-chart-3/20 to-orange-500/10" },
            { to: "/bookmarks", label: t.bookmarks, icon: BookmarkIcon, accent: "from-chart-4/20 to-pink-500/10" },
            { to: "/stats", label: t.myStats, icon: GraduationCap, accent: "from-teal-400/20 to-cyan-500/10" },
          ].map((a) => (
            <Link key={a.to} to={a.to} className="group block">
              <div className={`card-lift relative overflow-hidden rounded-[var(--radius)] border border-border bg-card p-4`}>
                
                <div className="relative flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-foreground/10 bg-muted/50 text-primary">
                    <a.icon className="size-5" />
                  </span>
                  <span className="truncate text-sm font-semibold transition-colors group-hover:text-primary">
                    {a.label}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Recent activity */}
      <section aria-label={t.recentActivity} className="mt-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {t.recentActivity}
        </h2>
        {attempts === undefined ? (
          <div className="mt-3 space-y-2">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : attempts.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{t.noRecentActivity}</p>
        ) : (
          <div className="mt-3 space-y-2">
            {attempts.slice(0, 5).map((a) => {
              const score = a.score ?? 0;
              const passed = score >= 10;
              return (
                <Link
                  key={a._id}
                  to={`/result/${a._id}`}
                  aria-label={t.viewResult}
                  className="group flex items-center gap-3 rounded-xl border border-border/60 bg-card/60 p-3 transition-all hover:border-primary/40 hover:bg-card/80 hover:shadow-sm"
                >
                  <div className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${passed ? "bg-chart-2/10" : "bg-destructive/10"}`}>
                    {passed ? (
                      <CheckCircle2 className="size-5 text-chart-2" />
                    ) : (
                      <CircleX className="size-5 text-destructive" />
                    )}
                  </div>
                  <span className="font-display text-lg font-semibold tabular-nums">
                    {score}
                    <span className="text-sm text-muted-foreground">/20</span>
                  </span>
                  <span className="ms-auto text-xs text-muted-foreground">
                    {a.submittedAt
                      ? new Date(a.submittedAt).toLocaleDateString(locale, {
                          day: "numeric",
                          month: "short",
                        })
                      : ""}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.addYear}</DialogTitle>
            <DialogDescription>{t.addYearBody}</DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t.itemNamePlaceholder}
            onKeyDown={(e) => {
              if (e.key === "Enter") void submitAdd();
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              {t.cancel}
            </Button>
            <Button disabled={!title.trim() || saving} onClick={() => void submitAdd()}>
              {t.create}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ProgressBoard practisedToday={practisedToday} />
    </AppShell>
  );
}
