import { useQuery } from "convex/react";
import { useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppShell, PageTitle } from "@/components/AppShell";
import { EmptyState, MissedArt } from "@/components/Illustrations";
import { useI18n, interpolate } from "@/i18n/i18n";
import { Link } from "react-router";
import { CalendarClock, Flame, NotebookPen, RotateCcw } from "lucide-react";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
const ALL = "all";

/**
 * The revision notebook: every question this student got wrong or only partly
 * right, ordered by how often it slipped, with the spaced-repetition date so
 * the list doubles as a "what to revise today" queue.
 */
export default function Missed() {
  const { t } = useI18n();
  const [dueOnly, setDueOnly] = useState(false);
  const [moduleId, setModuleId] = useState<string>(ALL);
  const modules = useQuery(api.review.listFilterModules);

  const missed = useQuery(
    api.review.getMissedQuestions,
    moduleId === ALL ? { dueOnly } : { dueOnly, moduleId: moduleId as Id<"modules"> },
  );

  const rows = useMemo(() => missed?.rows ?? [], [missed]);
  const dueCount = missed?.dueCount ?? 0;

  /** Replay the missed questions, grouped per paper so a run stays valid. */
  const redoIds = (examId: string) => {
    const ids = rows
      .filter((r) => r.examId === examId)
      .map((r) => r.question._id)
      .join(",");
    return ids;
  };

  return (
    <AppShell
      width="max-w-4xl"
      crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.missedTitle }]}
      >
      {/* Animated gradient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      <PageTitle
        icon={<NotebookPen className="size-5" />}
        title={t.missedTitle}
        subtitle={t.missedBody}
      />

      {/* Controls */}
      <div className="surface-premium mt-6 flex w-fit flex-wrap items-center gap-3 rounded-2xl border border-border/60 p-1.5">
        <div className="flex rounded-full border border-border/70 bg-card p-1">
          <button
            type="button"
            onClick={() => setDueOnly(false)}
            className={
              !dueOnly
                ? "rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
                : "rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            }
          >
            {t.missedAll}
          </button>
          <button
            type="button"
            onClick={() => setDueOnly(true)}
            className={
              dueOnly
                ? "rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
                : "rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            }
          >
            {t.missedDue}
          </button>
        </div>
        {modules && modules.length > 0 && (
          <Select value={moduleId} onValueChange={setModuleId}>
            <SelectTrigger className="h-9 w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t.missedAllModules}</SelectItem>
              {modules.map((m) => (
                <SelectItem key={m._id} value={m._id}>
                  {m.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {dueCount > 0 && !dueOnly && (
          <Badge variant="outline" className="gap-1.5 border-chart-3/40 text-chart-3">
            <CalendarClock className="size-3" />
            {interpolate(t.missedDueCount, { n: dueCount })}
          </Badge>
        )}
      </div>

      <div className="mt-6 space-y-3">
        {missed === undefined ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            art={<MissedArt className="w-full" />}
            title={dueOnly ? t.missedEmptyDueTitle : t.missedEmptyTitle}
            body={dueOnly ? t.missedEmptyDueBody : t.missedEmptyBody}
            action={
              <Button asChild>
                <Link to="/flashcards">{t.startPractice}</Link>
              </Button>
            }
          />
        ) : (
          rows.map((r) => (
            <Card key={r.question._id} className="card-lift py-0">
              <CardContent className="py-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className="gap-1 border-destructive/30 text-destructive"
                      >
                        <Flame className="size-3" />
                        {interpolate(t.missedTimes, { n: r.misses })}
                      </Badge>
                      <Badge variant="secondary" className="truncate">
                        {r.examTitle}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={
                          r.due
                            ? "border-chart-3/40 text-chart-3"
                            : "text-muted-foreground"
                        }
                      >
                        {r.due
                          ? t.missedDueNow
                          : /* eslint-disable-next-line react-hooks/purity */
                            interpolate(
                              t.missedNextReview,
                              { d: Math.max(0, Math.round((r.nextReviewAt - Date.now()) / 86400000)) },
                            )}
                      </Badge>
                    </div>
                    <p className="mt-2.5 font-medium leading-relaxed">{r.question.prompt}</p>
                    <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                      {r.question.options.map((opt, oi) => (
                        <div
                          key={oi}
                          className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1.5 text-sm text-muted-foreground"
                        >
                          <span className="flex size-5 shrink-0 items-center justify-center rounded bg-muted text-[10px] font-bold">
                            {LETTERS[oi]}
                          </span>
                          <span className="truncate">{opt}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <Button asChild variant="outline" size="sm" className="shrink-0 gap-1.5">
                    <Link
                      to={`/exam/${r.examId}?retryWrong=${redoIds(r.examId)}&mode=practice`}
                    >
                      <RotateCcw className="size-3.5" />
                      {t.missedRedo}
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </AppShell>
  );
}
