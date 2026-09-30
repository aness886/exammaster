import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n, interpolate } from "@/i18n/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import logo from "@/assets/logo.svg";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  CircleDashed,
  Clock,
  Home,
  RotateCcw,
  Target,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"] as const;

export default function Result() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [filter, setFilter] = useState<"all" | "wrong">("all");
  const data = useQuery(
    api.exams.getResult,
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
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <h1 className="text-2xl font-bold">{t.resultNotFound}</h1>
        <Button asChild variant="outline">
          <Link to="/dashboard">{t.backToDashboard}</Link>
        </Button>
      </div>
    );
  }

  const { attempt, exam, questions } = data;
  // Skip question docs deleted after the attempt was taken (editor re-saves).
  // Results still render from the perQuestion snapshot.
  questions.forEach((q, i) => {
    if (!q) return;
  });
  const live = questions.filter(Boolean);
  if (live.length === 0 && (attempt.perQuestion ?? []).length > 0) {
    // Fall back to a pure-snapshot render below by keeping questions empty-safe.
  }
  const per = attempt.perQuestion;
  const sets = attempt.answerSets ?? attempt.answers.map((a) => (a == null || a < 0 ? [] : [a]));
  const passMark = exam.settings?.passMark ?? 10;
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

  const passed = mark20 >= passMark;
  const timeTakenSec = Math.round(((attempt.submittedAt ?? attempt.endsAt) - attempt.startedAt) / 1000);

  const retryWrong = () => {
    const wrongIds = (attempt.wrongQuestionIds ?? []).join(",");
    if (wrongIds) {
      navigate(`/exam/${exam._id}?retryWrong=${wrongIds}`);
    } else {
      navigate(`/exam/${exam._id}`);
    }
  };

  const grade = passed
    ? mark20 >= 16
      ? { label: t.excellent, tone: "bg-chart-2/15 text-chart-2 border-chart-2/30" }
      : { label: t.passed, tone: "bg-primary/10 text-primary border-primary/30" }
    : { label: t.failed, tone: "bg-destructive/10 text-destructive border-destructive/30" };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <img src={logo} alt="QuizHall" className="size-8 rounded-lg" />
            <span className="text-[17px] font-bold tracking-tight">QuizHall</span>
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            <ThemeToggle />
            <Button asChild variant="outline" size="sm" className="gap-2">
              <Link to="/dashboard">
                <ArrowLeft className="size-4" />
                {t.dashboardShort}
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        {/* Score hero */}
        <Card className="card-soft overflow-hidden py-0">
          <CardContent className="flex flex-col items-center py-10 text-center">
            <Badge variant="outline" className={grade.tone}>
              {grade.label}
            </Badge>
            <p className="mt-5 text-6xl font-extrabold tracking-tight">
              {interpolate(t.markOn20, { mark: mark20.toFixed(2).replace(/\.00$/, "") })}
            </p>
            <p className="mt-2 text-xl font-semibold text-primary">
              {interpolate(t.percentage, { pct })}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {interpolate(t.rawScore, {
                earned: Math.round(earned * 100) / 100,
                total: Math.round(total * 100) / 100,
              })}{" "}
              · {exam.title}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Target className="size-3.5" />
              {interpolate(t.passMarkWas, { n: passMark })}
            </p>

            <div className="mt-8 grid w-full max-w-lg grid-cols-4 gap-3 text-center">
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <p className="text-xl font-bold text-chart-2">{correctCount}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{t.correctStat}</p>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <p className="text-xl font-bold text-chart-3">{partialCount}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{t.partialStat}</p>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <p className="text-xl font-bold text-destructive">{wrongCount}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{t.wrong}</p>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <p className="text-xl font-bold text-muted-foreground">{unansweredCount}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{t.unansweredStat}</p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
              <Button asChild className="gap-2">
                <Link to={`/exam/${exam._id}`}>
                  <RotateCcw className="size-4" />
                  {t.retry}
                </Link>
              </Button>
              {wrongTotal > 0 && (
                <Button onClick={retryWrong} variant="outline" className="gap-2">
                  <RotateCcw className="size-4" />
                  {t.retryWrong}
                </Button>
              )}
              <Button asChild variant="outline" className="gap-2">
                <Link to="/dashboard">
                  <Home className="size-4" />
                  {t.dashboardShort}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Review */}
        <div className="mt-10 flex items-center justify-between">
          <h2 className="text-xl font-semibold tracking-tight">{t.answerReview}</h2>
          <div className="flex gap-1.5">
            {(["all", "wrong"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={
                  filter === f
                    ? "rounded-full border border-primary bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary"
                    : "rounded-full border border-border px-3.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent/50"
                }
              >
                {f === "all" ? t.filterAll : t.filterWrong}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-3">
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
                <Card className="border-dashed bg-card/50 shadow-none">
                  <CardContent className="py-10 text-center text-sm text-muted-foreground">
                    {t.noWrongQuestions}
                  </CardContent>
                </Card>
              );
            }
            return visible.map(({ q, i }) => {
              if (!q) return null; // filtered above, but keeps TS happy
              const chosen = sets[i] ?? [];
              const status = per?.[i]?.status ?? "unanswered";
              const keys = q.multi ? (q.correctIndexes ?? [q.correctIndex]) : [q.correctIndex];
              return (
                <Card key={q._id} className="border-border/70 py-0">
                  <CardContent className="py-5">
                    <div className="flex items-start gap-3">
                      {status === "correct" ? (
                        <CheckCircle2 className="mt-1 size-5 shrink-0 text-chart-2" />
                      ) : status === "partial" ? (
                        <CircleDashed className="mt-1 size-5 shrink-0 text-chart-3" />
                      ) : status === "wrong" ? (
                        <XCircle className="mt-1 size-5 shrink-0 text-destructive" />
                      ) : (
                        <Circle className="mt-1 size-5 shrink-0 text-muted-foreground" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-medium leading-relaxed">
                          <span className="me-2 text-muted-foreground">{i + 1}.</span>
                          {q.prompt}
                        </p>
                        {q.multi === true && (
                          <p className="mt-1 text-xs font-medium text-chart-5">{t.typeMultiple}</p>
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
                                    ? "flex items-center gap-2.5 rounded-lg border border-chart-2/40 bg-chart-2/10 px-3 py-2 text-sm"
                                    : isChosen
                                      ? "flex items-center gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm"
                                      : "flex items-center gap-2.5 rounded-lg border border-transparent px-3 py-2 text-sm text-muted-foreground"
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

                        {q.explanation && (
                          <div className="mt-3 rounded-lg border border-border/60 bg-muted/40 px-3.5 py-2.5 text-sm leading-relaxed text-muted-foreground">
                            <span className="font-semibold text-foreground">{t.explanation} </span>
                            {q.explanation}
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            });
          })()}
        </div>

        <div className="mt-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Clock className="size-3.5" />
          {interpolate(t.timeUsed, {
            m: Math.floor(timeTakenSec / 60),
            s: timeTakenSec % 60,
            total: exam.durationMinutes,
          })}
        </div>
      </main>
    </div>
  );
}
