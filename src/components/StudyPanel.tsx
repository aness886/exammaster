import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Bell,
  CalendarDays,
  Flame,
  Target,
  TrendingUp,
  Trophy,
  Activity,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatTile } from "@/components/AppShell";
import { useI18n, interpolate } from "@/i18n/i18n";

type StudyStats = {
  remindersOptIn?: boolean;
  totalAttempts: number;
  totalQuestions: number;
  avgScore: number;
  bestScore: number;
  streak: number;
  longestStreak: number;
  thisWeek: number;
  weeklyGoal: number;
  examDate: number | null;
  history: { attemptId: string; at: number; pct: number; mark20: number; mode: string }[];
  byModule: { moduleId: string; title: string; yearTitle: string; pct: number; runs: number }[];
};

/** Accuracy bucket → tone. Kept local so the heatmap reads at a glance. */
function toneFor(pct: number) {
  if (pct >= 80) return { bar: "bg-chart-2", text: "text-chart-2", chip: "bg-chart-2/15" };
  if (pct >= 60) return { bar: "bg-chart-3", text: "text-chart-3", chip: "bg-chart-3/18" };
  if (pct >= 40) return { bar: "bg-chart-4", text: "text-chart-4", chip: "bg-chart-4/15" };
  return { bar: "bg-destructive", text: "text-destructive", chip: "bg-destructive/15" };
}

/**
 * The dashboard's study panel: streak, weekly goal, module accuracy heatmap,
 * score history and the countdown to the student's real exam.
 */
export function StudyPanel({
  stats,
  onSetGoal,
  onSetExamDate,
  onOpenModule,
  remindersOptIn,
  onToggleReminders,
}: {
  stats: StudyStats;
  onSetGoal?: (goal: number) => void;
  onSetExamDate?: (date: number | null) => void;
  /** Jump straight to a module from the heatmap. */
  onOpenModule?: (moduleId: string) => void;
  /** Weekly email reminder opt-in state. */
  remindersOptIn?: boolean;
  onToggleReminders?: (optIn: boolean) => void;
}) {
  const { t, locale } = useI18n();
  const [goalOpen, setGoalOpen] = useState(false);
  const [goalDraft, setGoalDraft] = useState(stats.weeklyGoal);
  const [dateOpen, setDateOpen] = useState(false);
  const [dateDraft, setDateDraft] = useState(
    stats.examDate ? new Date(stats.examDate).toISOString().slice(0, 10) : "",
  );

  // Pinned at mount: the countdown and the plan shouldn't shift on re-render.
  const [now] = useState(() => Date.now());

  const daysLeft = useMemo(() => {
    if (!stats.examDate) return null;
    return Math.ceil((stats.examDate - now) / (24 * 60 * 60 * 1000));
  }, [stats.examDate, now]);

  const goalPct = Math.min(100, Math.round((stats.thisWeek / Math.max(1, stats.weeklyGoal)) * 100));
  const goalMet = stats.thisWeek >= stats.weeklyGoal;

  // A rough week-by-week plan: how many modules still need practice, spread
  // over the weeks left before the exam.
  const plan = useMemo(() => {
    if (daysLeft === null) return null;
    const realModules = stats.byModule.filter((m) => m.moduleId !== "loose");
    const moduleCount = Math.max(1, realModules.length);
    if (daysLeft <= 0) return { kind: "final" as const, perWeek: stats.weeklyGoal };
    const weeks = Math.max(1, Math.ceil(daysLeft / 7));
    const perWeek = Math.max(1, Math.ceil(moduleCount / weeks));
    return { kind: (weeks <= 1 ? "final" : "spread") as "final" | "spread", perWeek, moduleCount };
  }, [daysLeft, stats.byModule, stats.weeklyGoal]);

  return (
    <section className="space-y-6">
      {/* ---------------------------------------------------- top stat row */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          icon={<Flame className="size-5" />}
          label={t.streak}
          value={interpolate(t.dayStreak, { n: stats.streak })}
          tone="amber"
        />
        <StatTile
          icon={<Target className="size-5" />}
          label={t.averageScore}
          value={`${stats.avgScore}%`}
          tone="green"
        />
        <StatTile
          icon={<Trophy className="size-5" />}
          label={t.bestScore}
          value={`${stats.bestScore}%`}
          tone="violet"
        />
        <StatTile
          icon={<Activity className="size-5" />}
          label={t.totalQuestions}
          value={stats.totalQuestions}
          tone="primary"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ------------------------------------------------------ weekly goal */}
        <div className="card-lift p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-sm font-bold">
                <CalendarDays className="size-4 text-primary" />
                {t.weeklyGoal}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {interpolate(t.thisWeek, {}) === t.thisWeek
                  ? `${stats.thisWeek} / ${stats.weeklyGoal}`
                  : `${stats.thisWeek} / ${stats.weeklyGoal}`}
              </p>
            </div>
            {onSetGoal && (
              <Button variant="ghost" size="sm" onClick={() => setGoalOpen(true)} className="text-xs">
                {t.setGoal}
              </Button>
            )}
          </div>
          <Progress value={goalPct} className="mt-4 h-2.5" />
          <p className="mt-2 text-xs font-semibold text-chart-2">
            {goalMet ? t.goalMet : `${goalPct}%`}
          </p>
        </div>

        {/* ------------------------------------------------------- exam date */}
        <div className="card-lift relative overflow-hidden p-5">
          <div aria-hidden className="grad-bg-soft absolute inset-0" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-sm font-bold">
                <TrendingUp className="size-4 text-chart-4" />
                {t.examDate}
              </p>
              {stats.examDate ? (
                <>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {new Date(stats.examDate).toLocaleDateString(locale, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })}
                  </p>
                  <p className="mt-3 text-2xl font-extrabold tabular-nums text-primary">
                    {daysLeft === null ? null : daysLeft > 0 ? interpolate(t.daysLeft, { n: daysLeft }) : daysLeft === 0 ? t.examToday : t.examPassed}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">{t.examDateHint}</p>
              )}
            </div>
            {onSetExamDate && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDateOpen(true)}
                className="text-xs"
              >
                {t.setExamDate}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* ------------------------------------------------- module heatmap */}
      <div className="card-lift p-5">
        <p className="flex items-center gap-1.5 text-sm font-bold">
          <Activity className="size-4 text-chart-3" />
          {t.accuracyByModule}
        </p>
        {stats.byModule.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{t.noHistory}</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {stats.byModule.slice(0, 8).map((m) => {
              const tone = toneFor(m.pct);
              return (
                <button
                  key={m.moduleId}
                  type="button"
                  onClick={() => m.moduleId !== "loose" && onOpenModule?.(m.moduleId)}
                  className="group block w-full text-start"
                  disabled={m.moduleId === "loose"}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-medium">{m.title}</span>
                    <span className={`shrink-0 text-sm font-extrabold tabular-nums ${tone.text}`}>
                      {m.pct}%
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                    <motion.div
                      className={`h-full rounded-full ${tone.bar}`}
                      initial={{ width: 0 }}
                      whileInView={{ width: `${m.pct}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                    />
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {m.yearTitle} · {m.runs} {t.attemptsCompleted.toLowerCase()}
                  </p>
                </button>
              );
            })}
            {stats.byModule.length > 0 && stats.byModule[0].pct < 60 && (
              <p className="pt-1 text-xs font-semibold text-destructive">
                {t.weakSpots}: {stats.byModule[0].title}
              </p>
            )}
          </div>
        )}
      </div>

      {/* -------------------------------------------------------- study plan */}
      <div className="card-lift p-5">
        <p className="flex items-center gap-1.5 text-sm font-bold">
          <CalendarDays className="size-4 text-primary" />
          {t.studyPlan}
        </p>
        {plan === null ? (
          <p className="mt-2 text-sm text-muted-foreground">{t.planNoDate}</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
              <span>
                {plan.kind === "final"
                  ? t.planFinalWeek
                  : interpolate(
                      stats.thisWeek >= plan.perWeek ? t.planOnTrack : t.planBehind,
                      { n: plan.perWeek, m: plan.moduleCount },
                    )}
              </span>
            </li>
            {stats.byModule[0] && stats.byModule[0].moduleId !== "loose" && (
              <li className="flex items-start gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-destructive" />
                <span>
                  <span className="font-medium text-foreground">
                    {t.weakSpots}: {stats.byModule[0].title}
                  </span>
                </span>
              </li>
            )}
          </ul>
        )}

        {onToggleReminders && (
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/60 pt-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-medium">
                <Bell className="size-4 text-chart-4" />
                {t.remindersTitle}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">{t.remindersBody}</p>
            </div>
            <Switch
              checked={!!remindersOptIn}
              onCheckedChange={(v) => onToggleReminders(v)}
              aria-label={t.remindersTitle}
            />
          </div>
        )}
      </div>

      {/* --------------------------------------------------- score history */}
      {stats.history.length > 1 && (
        <div className="card-lift p-5">
          <p className="flex items-center gap-1.5 text-sm font-bold">
            <TrendingUp className="size-4 text-primary" />
            {t.scoreHistory}
          </p>
          <ScoreSparkline history={stats.history} />
        </div>
      )}

      {/* --------------------------------------------------------- dialogs */}
      <Dialog open={goalOpen} onOpenChange={setGoalOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.weeklyGoal}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 5, 7, 10, 14, 21].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setGoalDraft(n)}
                className={
                  goalDraft === n
                    ? "rounded-xl border-2 border-primary bg-primary/5 py-2.5 text-sm font-bold"
                    : "rounded-xl border border-border py-2.5 text-sm transition-colors hover:bg-accent/50"
                }
              >
                {n}
              </button>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGoalOpen(false)}>
              {t.cancel}
            </Button>
            <Button
              onClick={() => {
                onSetGoal?.(goalDraft);
                setGoalOpen(false);
              }}
            >
              {t.saveSettings}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dateOpen} onOpenChange={setDateOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.examDate}</DialogTitle>
          </DialogHeader>
          <input
            type="date"
            value={dateDraft}
            onChange={(e) => setDateDraft(e.target.value)}
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
          />
          <DialogFooter>
            {stats.examDate && (
              <Button
                variant="ghost"
                onClick={() => {
                  onSetExamDate?.(null);
                  setDateOpen(false);
                }}
                className="me-auto text-destructive hover:text-destructive"
              >
                {t.delete}
              </Button>
            )}
            <Button variant="outline" onClick={() => setDateOpen(false)}>
              {t.cancel}
            </Button>
            <Button
              disabled={!dateDraft}
              onClick={() => {
                if (!dateDraft) return;
                onSetExamDate?.(new Date(`${dateDraft}T09:00:00`).getTime());
                setDateOpen(false);
              }}
            >
              {t.saveSettings}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** Minimal inline line chart for score-over-time. */
function ScoreSparkline({
  history,
}: {
  history: { at: number; pct: number; mark20: number }[];
}) {
  const W = 600;
  const H = 140;
  const pad = 8;
  const step = history.length > 1 ? (W - pad * 2) / (history.length - 1) : 0;
  const points = history.map((h, i) => {
    const x = pad + i * step;
    const y = pad + (1 - Math.max(0, Math.min(100, h.pct)) / 100) * (H - pad * 2);
    return { x, y, ...h };
  });
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const area = `${line} L${points[points.length - 1]?.x ?? 0},${H} L${points[0]?.x ?? 0},${H} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 w-full" role="img" aria-label="score history">
      <defs>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#spark-fill)" />
      <motion.path
        d={line}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, ease: "easeOut" }}
      />
      {points.map((p, i) => (
        <circle
          key={p.at + "-" + i}
          cx={p.x}
          cy={p.y}
          r={i === points.length - 1 ? 5 : 3}
          fill="var(--primary)"
        />
      ))}
    </svg>
  );
}
