import { useMutation, useQuery } from "convex/react";
import { motion } from "framer-motion";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n, interpolate } from "@/i18n/i18n";
import { AppShell } from "@/components/AppShell";
import { ScoreRing } from "@/components/ScoreRing";
import { ShareResultCard } from "@/components/ShareResultCard";
import { EmptyState, SearchArt } from "@/components/Illustrations";
import {
  Brain,
  CheckCircle2,
  ChevronRight,
  Circle,
  CircleDashed,
  Clock3,
  Filter,
  Flag,
  GraduationCap,
  Home,
  ListChecks,
  RotateCcw,
  Share2,
  Target,
  TrendingUp,
  CircleX,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link, useNavigate, useParams } from "react-router";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { printCertificate } from "@/lib/certificate";
import { fadeUp, stagger } from "@/lib/motion";
import { Award, Printer } from "lucide-react";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"] as const;

/** Trim a point value to at most 2 decimals without trailing zeroes. */
function fmt(n: number): string {
  return String(Math.round(n * 100) / 100);
}

export default function Result() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const { t, locale, dir } = useI18n();
  const { user } = useAuth();
  const [filter, setFilter] = useState<"all" | "wrong">("all");
  // Report-a-faulty-question flow.
  const [reportFor, setReportFor] = useState<{ id: string; exam: string; chosen: number[] } | null>(null);
  const [reportReason, setReportReason] = useState("");
  const reportQuestion = useMutation(api.review.reportQuestion);
  const reportedIds = useQuery(api.review.listMyReportedIds);

  const openReport = (id: string, exam: string, chosen: number[]) => {
    setReportFor({ id, exam, chosen });
    setReportReason("");
  };
  const sendReport = async () => {
    if (!reportFor) return;
    try {
      await reportQuestion({
        questionId: reportFor.id as Id<"questions">,
        examId: reportFor.exam as Id<"exams">,
        reason: reportReason.trim() || undefined,
        chosen: reportFor.chosen,
      });
      toast.success(t.reportSent);
      setReportFor(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };
  const data = useQuery(
    api.quality.getResult,
    attemptId ? { attemptId: attemptId as Id<"attempts"> } : "skip",
  );

  if (data === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">{t.loadingResults}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <AppShell width="max-w-4xl">
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <h1 className="text-2xl font-semibold">{t.resultNotReady}</h1>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">{t.resultNotReadyBody}</p>
          <Button asChild variant="outline" className="mt-6">
            <Link to="/dashboard">{t.backToDashboard}</Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  const { attempt, exam, questions } = data;
  // A concours blanc has no exam row; the attempt carries its own title.
  const isMock = !!attempt.mockTitle;
  const paperTitle = attempt.mockTitle ?? exam?.title ?? t.concoursTitle;
  const examRef = exam?._id;
  const per = attempt.perQuestion;
  const sets = attempt.answerSets ?? attempt.answers.map((a) => (a == null || a < 0 ? [] : [a]));
  const passMark = exam?.settings?.passMark ?? 10;
  const mark20 = attempt.mark20 ?? 0;
  const pct = attempt.score ?? 0;
  const earned = attempt.earnedPoints ?? 0;
  const total = attempt.totalPoints ?? questions.length;

  const countBy = (status: string) => per?.filter((p) => p.status === status).length ?? 0;
  const correctCount = countBy("correct");
  const partialCount = countBy("partial");
  const wrongCount = countBy("wrong");
  const unansweredCount = countBy("unanswered");
  const wrongTotal = wrongCount + partialCount;
  // Each question's share of the 20 points, for the per-question breakdown.
  const share = questions.length > 0 ? 20 / questions.length : 0;

  const passed = mark20 >= passMark;
  const timeTakenSec = Math.round(
    ((attempt.submittedAt ?? Date.now()) - attempt.startedAt) / 1000,
  );

  /** Feature 13: a printable certificate for a passed run. */
  const downloadCertificate = () => {
    const submitted = attempt.submittedAt ?? Date.now();
    // Short, stable, printable reference derived from the attempt id.
    const reference = (attemptId ?? "").replace(/[^a-zA-Z0-9]/g, "").slice(-8).toUpperCase();
    const ok = printCertificate({
      studentName: user?.name ?? t.certificateStudent,
      paperTitle,
      mark20,
      pct,
      dateLabel: new Date(submitted).toLocaleDateString(locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
      reference: `QP-${reference}`,
      labels: {
        title: t.certificateTitle,
        awardedTo: t.certificateAwardedTo,
        completed: t.certificateCompleted,
        mark: t.certificateMark,
        date: t.certificateDate,
        ref: t.certificateRef,
        footer: t.certificateFooter,
        seal: t.certificateSeal,
      },
      dir,
    });
    if (!ok) toast.error(t.certificatePopupBlocked);
  };

  const retryWrong = () => {
    const wrongIds = (attempt.wrongQuestionIds ?? []).join(",");
    if (!examRef) return;
    if (wrongIds) {
      navigate(`/exam/${examRef}?retryWrong=${wrongIds}`);
    } else {
      navigate(`/exam/${examRef}`);
    }
  };

  /** Tutor mode: the missed questions only, untimed, with explanations. */
  const startTutor = () => {
    if (!examRef) return;
    const wrongIds = (attempt.wrongQuestionIds ?? []).join(",");
    navigate(`/exam/${examRef}?mode=practice&tutor=1${wrongIds ? `&retryWrong=${wrongIds}` : ""}`);
  };

  const grade = passed
    ? mark20 >= 16
      ? {
          label: t.excellent,
          tone: "border-chart-2/30 bg-chart-2/10 text-chart-2",
          headline: t.resultHeadlineExcellent,
        }
      : {
          label: t.passed,
          tone: "border-primary/30 bg-primary/10 text-primary",
          headline: t.resultHeadlinePassed,
        }
    : {
        label: t.failed,
        tone: "border-destructive/30 bg-destructive/10 text-destructive",
        headline: t.resultHeadlineFailed,
      };

  const statTiles = [
    { icon: CheckCircle2, label: t.correctStat, value: correctCount, tone: "green" as const },
    { icon: CircleDashed, label: t.partialStat, value: partialCount, tone: "amber" as const },
    { icon: CircleX, label: t.wrong, value: wrongCount, tone: "rose" as const },
    { icon: Circle, label: t.unansweredStat, value: unansweredCount, tone: "primary" as const },
  ];

  // Knowledge vs. luck: how the student rated each answer, split by outcome.
  const confidence = attempt.confidence ?? [];
  const rated = confidence.filter(Boolean);
  const confidentCorrect = per?.filter(
    (p, i) => p.status === "correct" && confidence[i] === "sure",
  ).length ?? 0;
  const confidentWrong = per?.filter(
    (p, i) => p.status !== "correct" && confidence[i] === "sure",
  ).length ?? 0;
  const luckyGuess = per?.filter(
    (p, i) => p.status === "correct" && confidence[i] === "guess",
  ).length ?? 0;

  return (
    <AppShell
      width="max-w-4xl"
      crumbs={[
        ...(examRef ? [{ label: paperTitle, to: `/exam/${examRef}` }] : [{ label: paperTitle }]),
        { label: t.answerReview },
      ]}
    >
      {/* Animated gradient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      {/* --------------------------------------------------------- score hero */}
      <section className="surface-premium relative overflow-hidden rounded-3xl border border-border/60 p-6 sm:p-10">
        <div className="relative flex flex-col items-center gap-8 text-center md:flex-row md:gap-10 md:text-start">
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.21, 0.47, 0.32, 0.98] }}
          >
            <ScoreRing value={pct} size={188}>
              <Badge variant="outline" className={grade.tone}>
                {grade.label}
              </Badge>
              <p className="mt-2 text-4xl font-extrabold tracking-tight tabular-nums">
                {mark20.toFixed(2).replace(/\.00$/, "")}
                <span className="text-lg text-muted-foreground">/20</span>
              </p>
              <p className="text-sm font-bold text-primary">{interpolate(t.percentage, { pct })}</p>
            </ScoreRing>
          </motion.div>

          <div className="min-w-0 flex-1">
            <h1 className="text-balance text-title font-semibold tracking-tight">
              {grade.headline}
            </h1>
            <p className="mt-2 truncate text-sm text-muted-foreground">{paperTitle}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5 md:justify-start">
              <span className="flex items-center gap-1.5 border border-border/70 bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur">
                <Target className="size-3.5" />
                {interpolate(t.passMarkWas, { n: passMark })}
              </span>
              <span className="flex items-center gap-1.5 border border-border/70 bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur">
                <ListChecks className="size-3.5" />
                {interpolate(t.rawScore, {
                  earned: Math.round(earned * 100) / 100,
                  total: Math.round(total * 100) / 100,
                })}
              </span>
              <span className="flex items-center gap-1.5 border border-border/70 bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur">
                <Clock3 className="size-3.5" />
                {interpolate(t.timeUsed, {
                  m: Math.floor(timeTakenSec / 60),
                  s: timeTakenSec % 60,
                })}
              </span>
            </div>

            <div className="mt-7 flex flex-wrap justify-center gap-2.5 md:justify-start">
              <Button asChild className="gap-2" disabled={!examRef}>
                <Link to={examRef ? `/exam/${examRef}` : "/concours"}>
                  <RotateCcw className="size-4" />
                  {examRef ? t.retry : t.concoursRunAgain}
                </Link>
              </Button>
              {wrongTotal > 0 && examRef && (
                <Button onClick={retryWrong} variant="outline" className="gap-2">
                  <Filter className="size-4" />
                  {t.retryWrong}
                </Button>
              )}
              {wrongTotal > 0 && examRef && (
                <Button onClick={startTutor} variant="outline" className="gap-2">
                  <GraduationCap className="size-4" />
                  {t.tutorStart}
                </Button>
              )}
              {passed ? (
                <Button onClick={downloadCertificate} variant="outline" className="gap-2">
                  <Award className="size-4" />
                  {t.certificateAction}
                </Button>
              ) : (
                <span className="flex items-center gap-1.5 rounded-xl border border-dashed border-border/70 px-3 py-2 text-xs text-muted-foreground">
                  <Printer className="size-3.5" />
                  {t.certificateLocked}
                </span>
              )}
              <Button asChild variant="ghost" className="gap-2">
                <Link to="/dashboard">
                  <Home className="size-4" />
                  {t.dashboardShort}
                </Link>
              </Button>
            </div>

            {/* Tutor mode explainer */}
            {wrongTotal > 0 && (
              <section className="mt-6 rounded-lg border border-chart-4/25 bg-chart-4/8 p-4">
                <p className="flex items-center gap-1.5 text-sm font-bold">
                  <GraduationCap className="size-4 text-chart-4" />
                  {t.tutorMode}
                </p>
                <p className="mt-1.5 text-sm text-muted-foreground">{t.tutorModeBody}</p>
              </section>
            )}

            {/* Shareable score card */}
            <div className="mt-6 border-t border-border/60 pt-5">
              <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Share2 className="size-3.5" />
                {t.shareResultBody}
              </p>
              <ShareResultCard
                examTitle={paperTitle}
                mark20={mark20}
                pct={pct}
                correct={correctCount}
                total={questions.length}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------- knowledge vs. luck */}
      {rated.length > 0 && (
        <section className="surface-premium mt-6 rounded-2xl border border-border/60 p-5">
          <p className="flex items-center gap-1.5 text-sm font-bold">
            <Brain className="size-4 text-chart-4" />
            {t.luckLabel}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { label: t.confidentCorrect, value: confidentCorrect, tone: "text-chart-2" },
              { label: t.luckyGuess, value: luckyGuess, tone: "text-chart-3" },
              { label: t.confidentWrong, value: confidentWrong, tone: "text-destructive" },
            ].map((c) => (
              <div key={c.label} className="rounded-xl bg-muted/40 px-3.5 py-3 text-center">
                <p className={`text-2xl font-extrabold tabular-nums ${c.tone}`}>{c.value}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{c.label}</p>
              </div>
            ))}
          </div>
          {confidentWrong > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              {t.confidenceHint}
            </p>
          )}
        </section>
      )}

      {/* ------------------------------------------------------------- counters */}
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statTiles.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.1 + i * 0.06 }}
            className="card-soft flex items-center gap-3 p-4"
          >
            <span
              className={`flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ring-foreground/10 ${
                s.tone === "green"
                  ? "bg-chart-2/15 text-chart-2"
                  : s.tone === "amber"
                    ? "bg-chart-3/20 text-chart-3"
                    : s.tone === "rose"
                      ? "bg-destructive/15 text-destructive"
                      : "bg-primary/15 text-primary"
              }`}
            >
              <s.icon className="size-5" />
            </span>
            <div>
              <p className="text-xl font-extrabold tabular-nums">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* --------------------------------------------------------------- review */}
      <section className="mt-11">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <TrendingUp className="size-5 text-primary" />
            {t.answerReview}
          </h2>
          <div className="flex rounded-lg border border-border/70 bg-card/80 p-1 backdrop-blur-sm">
            {(["all", "wrong"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={
                  filter === f
                    ? "bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-colors"
                    : "px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                }
              >
                {f === "all" ? t.filterAll : interpolate(t.filterWrongN, { n: wrongTotal })}
              </button>
            ))}
          </div>
        </div>

        <motion.div
          className="mt-5 space-y-3"
          initial="hidden"
          animate="show"
          variants={stagger}
        >
          {(() => {
            const visible = questions
              .map((q, i) => ({ q, i }))
              .filter(({ i }) => {
                if (filter === "all") return true;
                const s = per?.[i]?.status ?? "unanswered";
                return s === "wrong" || s === "partial";
              });
            if (visible.length === 0) {
              return (
                <EmptyState
                  art={<SearchArt className="w-full" />}
                  title={t.emptyWrongTitle}
                  body={t.emptyWrongBody}
                  action={
                    <Button variant="outline" onClick={() => setFilter("all")}>
                      {t.filterAll}
                    </Button>
                  }
                />
              );
            }
            return visible.map(({ q, i }) => {
              if (!q) return null;
              const chosen = sets[i] ?? [];
              const status = per?.[i]?.status ?? "unanswered";
              const keys = q.multi ? (q.correctIndexes ?? [q.correctIndex]) : [q.correctIndex];
              return (
                <motion.div key={q._id} variants={fadeUp}>
                <Card className="card-lift py-0">
                  <CardContent className="py-5">
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                          status === "correct"
                            ? "bg-chart-2/15 text-chart-2"
                            : status === "partial"
                              ? "bg-chart-3/20 text-chart-3"
                              : status === "wrong"
                                ? "bg-destructive/15 text-destructive"
                                : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium leading-relaxed">{q.prompt}</p>
                        {q.multi === true && (
                          <p className="mt-1 text-xs font-semibold text-chart-4">{t.typeMultiple}</p>
                        )}

                        <div className="mt-3 space-y-1.5">
                          {q.options.map((opt, oi) => {
                            const isKey = keys.includes(oi);
                            const isChosen = chosen.includes(oi);
                            return (
                              <div
                                key={oi}
                                className={
                                  isKey
                                    ? "flex items-center gap-2.5 rounded-xl border border-chart-2/40 bg-chart-2/10 px-3 py-2 text-sm"
                                    : isChosen
                                      ? "flex items-center gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm"
                                      : "flex items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-sm text-muted-foreground"
                                }
                              >
                                <span className="flex size-5 shrink-0 items-center justify-center rounded bg-muted text-[10px] font-bold text-foreground/70">
                                  {LETTERS[oi]}
                                </span>
                                <span className={isChosen ? "font-medium" : ""}>{opt}</span>
                                {isKey && (
                                  <span className="ms-auto text-xs font-semibold text-chart-2">
                                    {t.correctAnswer}
                                  </span>
                                )}
                                {isChosen && !isKey && (
                                  <span className="ms-auto text-xs font-semibold text-destructive">
                                    {t.yourAnswer}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {chosen.length === 0 && (
                          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Circle className="size-3" />
                            {t.youSkipped}
                          </p>
                        )}

                        {/* Per-question points: the 20 split, made explicit. */}
                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={
                              status === "correct"
                                ? "bg-chart-2/12 px-2.5 py-1 font-semibold text-chart-2"
                                : status === "partial"
                                  ? "bg-chart-3/15 px-2.5 py-1 font-semibold text-chart-3"
                                  : "bg-muted px-2.5 py-1 font-semibold text-muted-foreground"
                            }
                          >
                            {interpolate(t.pointsEarned, {
                              got: fmt(per?.[i]?.points ?? 0),
                              max: fmt(share),
                            })}
                          </span>
                          <span className="text-muted-foreground/80">
                            {interpolate(t.questionShare, {
                              n: correctCount === 0 ? 0 : keys.length,
                              pts: fmt(share),
                            })}
                          </span>
                        </div>

                        {q.explanation && (
                          <div className="mt-3 rounded-xl border border-border/60 bg-muted/40 px-3.5 py-2.5 text-sm leading-relaxed text-muted-foreground">
                            <span className="font-semibold text-foreground">{t.explanation} </span>
                            {q.explanation}
                          </div>
                        )}

                        {!reportedIds?.includes(q._id) && (
                          <div className="mt-3">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
                              onClick={() =>
                                openReport(q._id, examRef ?? (q as { examId?: string }).examId ?? "", chosen)
                              }
                            >
                              <Flag className="size-3" />
                              {t.reportQuestion}
                            </Button>
                          </div>
                        )}
                      </div>
                      <ChevronRight className="mt-1 hidden size-4 shrink-0 text-muted-foreground/40 sm:block rtl:-scale-x-100" />
                    </div>
                  </CardContent>
                </Card>
                </motion.div>
              );
            });
          })()}
        </motion.div>
      </section>

      {/* Report-a-question dialog */}
      <Dialog open={!!reportFor} onOpenChange={(o) => !o && setReportFor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.reportQuestionTitle}</DialogTitle>
            <DialogDescription>{t.reportQuestionBody}</DialogDescription>
          </DialogHeader>
          <Textarea
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder={t.reportQuestionPlaceholder}
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReportFor(null)}>
              {t.cancel}
            </Button>
            <Button onClick={() => void sendReport()}>{t.reportSend}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
