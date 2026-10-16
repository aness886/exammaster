import { useMutation, useQuery } from "convex/react";
import { motion } from "framer-motion";
import { Link } from "react-router";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { useI18n, interpolate } from "@/i18n/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Award, BellRing, Crown, Flame, Gem, Moon, Star, Target, TrendingUp, Zap } from "lucide-react";
import { useEffect, useState } from "react";

/** Badge catalogue mirroring convex/gamification.ts (icons, never emoji). */
const BADGE_DEFS = [
  { id: "first_exam", icon: Target, labelKey: "badgeFirstExam" },
  { id: "streak_3", icon: Flame, labelKey: "badgeStreak3" },
  { id: "streak_7", icon: Zap, labelKey: "badgeStreak7" },
  { id: "perfect_20", icon: Star, labelKey: "badgePerfect20" },
  { id: "ten_exams", icon: Gem, labelKey: "badgeTenExams" },
  { id: "night_owl", icon: Moon, labelKey: "badgeNightOwl" },
] as const;

/**
 * Progress layer of the student home: this week's leaderboard, the badge
 * shelf, and the daily practice nudge (with its opt-in switch).
 */
export function ProgressBoard({ practisedToday }: { practisedToday: boolean }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const board = useQuery(api.gamification.getWeeklyLeaderboard);
  const badges = useQuery(api.gamification.listBadges);
  const nudge = useQuery(api.gamification.getDailyReminder);
  const setNudge = useMutation(api.gamification.setDailyReminder);
  const setOptIn = useMutation(api.study.setLeaderboardOptIn);
  const attempts = useQuery(api.quality.listMyAttempts);

  const [dismissedToday, setDismissedToday] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState<string | null>(null);

  // Surfacing a freshly earned badge once, then forgetting it.
  const [seen, setSeen] = useState<string[] | null>(null);
  useEffect(() => {
    if (!badges) return;
    if (seen === null) {
      setSeen(badges);
      return;
    }
    const fresh = badges.filter((b) => !seen.includes(b));
    if (fresh.length > 0) {
      setSeen(badges);
      for (const id of fresh) {
        const def = BADGE_DEFS.find((b) => b.id === id);
        toast.success(
          `${t.badgeNew}: ${def ? t[def.labelKey] : id}`,
        );
      }
    }
  }, [badges, seen, t]);

  const today = new Date().toDateString();
  const optedIn = nudge?.optedIn === true;
  const showNudge = optedIn && !practisedToday && dismissedToday !== today;

  const lastAttempt = attempts?.[0];
  const targetExamId = lastAttempt?.examId as string | undefined;

  return (
    <div className="space-y-4">
      {/* ------------------------------------------------- daily nudge */}
      {showNudge && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/25 bg-primary/5 p-4"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <BellRing className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">{t.dailyNudgeTitle}</p>
            <p className="text-xs text-muted-foreground">{t.dailyNudgeBody}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="text-xs"
              onClick={() => setDismissedToday(today)}
            >
              {t.dailyNudgeDismiss}
            </Button>
            <Button asChild size="sm" className="gap-1.5">
              <Link to={targetExamId ? `/exam/${targetExamId}` : "/dashboard"}>
                <Target className="size-3.5" />
                {t.dailyNudgeCta}
              </Link>
            </Button>
          </div>
        </motion.div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        {/* --------------------------------------------- weekly board */}
        <section className="card-soft overflow-hidden p-0">
          <header className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-bold">
              <Crown className="size-4 text-chart-3" />
              {t.weeklyBoard}
            </p>
            <button
              type="button"
              onClick={() =>
                void setOptIn({ optIn: !(board?.myOptIn ?? false) }).catch((e) =>
                  toast.error(e instanceof Error ? e.message : String(e)),
                )
              }
              className="text-xs font-semibold text-primary hover:underline"
            >
              {board?.myOptIn ? t.weeklyBoardLeave : t.weeklyBoardJoin}
            </button>
          </header>

          {(board?.rows.length ?? 0) === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              {t.weeklyBoardEmpty}
            </p>
          ) : (
            <ol className="divide-y divide-border/40">
              {(board?.rows ?? []).slice(0, 8).map((r) => (
                <li
                  key={r.userId}
                  className={
                    r.isMe
                      ? "flex items-center gap-3 bg-primary/8 px-4 py-2.5"
                      : "flex items-center gap-3 px-4 py-2.5"
                  }
                >
                  <span className="flex w-6 shrink-0 items-center justify-center text-sm font-extrabold">
                    {r.rank === 1 ? (
                      <Crown className="size-4 text-chart-4" />
                    ) : (
                      `#${r.rank}`
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {r.name}
                    {r.isMe && (
                      <UiBadge className="ms-2 bg-primary/15 text-[10px] text-primary hover:bg-primary/15">
                        {t.you}
                      </UiBadge>
                    )}
                  </span>
                  <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-primary">
                    {Math.round(r.pct)}%
                  </span>
                </li>
              ))}
            </ol>
          )}

          {board && !board.myOptIn && (
            <div className="border-t border-border/60 px-4 py-3">
              <p className="text-xs text-muted-foreground">
                {t.weeklyBoardOptedOut}
              </p>
              <div className="mt-2 flex gap-2">
                <Input
                  defaultValue={user?.name ?? ""}
                  placeholder={t.weeklyBoardNamePlaceholder}
                  className="h-8 text-sm"
                  onChange={(e) => setNameDraft(e.target.value)}
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!nameDraft?.trim()}
                  onClick={() => {
                    if (!nameDraft?.trim()) return;
                    void setOptIn({ optIn: true, name: nameDraft.trim() });
                    setNameDraft(null);
                  }}
                >
                  {t.weeklyBoardJoin}
                </Button>
              </div>
            </div>
          )}
        </section>

        {/* -------------------------------------------------- badges */}
        <section className="card-soft overflow-hidden p-0">
          <header className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-bold">
              <Award className="size-4 text-chart-4" />
              {t.badgesTitle}
            </p>
            <span className="text-xs text-muted-foreground">
              {(badges ?? []).length}/{BADGE_DEFS.length}
            </span>
          </header>

          <div className="grid grid-cols-3 gap-2 p-4">
            {BADGE_DEFS.map((b, i) => {
              const earned = (badges ?? []).includes(b.id);
              return (
                <motion.div
                  key={b.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.25, delay: i * 0.03 }}
                  title={`${t[b.labelKey]}${earned ? "" : ` — ${t.badgesLocked}`}`}
                  className={
                    earned
                      ? "flex flex-col items-center gap-1 rounded-xl border border-chart-4/30 bg-chart-4/10 px-2 py-3 text-center"
                      : "flex flex-col items-center gap-1 rounded-xl border border-border/50 bg-muted/25 px-2 py-3 text-center opacity-50 grayscale"
                  }
                >
                  <b.icon className="size-6 leading-none text-chart-4" />
                  <span className="text-[10px] font-semibold leading-tight">
                    {t[b.labelKey]}
                  </span>
                </motion.div>
              );
            })}
          </div>

          {(badges ?? []).length === 0 && (
            <p className="px-4 pb-4 text-center text-xs text-muted-foreground">
              {t.badgesEmpty}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-border/60 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">{t.dailyNudgeTitle}</p>
              <p className="text-xs text-muted-foreground">
                {optedIn ? t.dailyNudgeOn : t.dailyNudgeOff}
              </p>
            </div>
            <Switch
              checked={optedIn}
              onCheckedChange={(v) => void setNudge({ optedIn: v })}
              aria-label={t.dailyNudgeEnable}
            />
          </div>
        </section>
      </div>

      {/* Streak strip — small, always visible, sits under both cards. */}
      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border/60 bg-card/60 px-4 py-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Flame className="size-4 text-chart-3" />
          {interpolate(t.questionsCount, { n: attempts?.length ?? 0 })}
        </span>
        <span className="flex items-center gap-1.5">
          <TrendingUp className="size-4 text-chart-2" />
          {attempts && attempts.length > 0
            ? `${Math.round(
                attempts.reduce((s, a) => s + (a.score ?? 0), 0) / attempts.length,
              )}%`
            : "—"}
        </span>
      </div>
    </div>
  );
}