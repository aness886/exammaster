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
  Clock,
  Home,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";

const LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

export default function Result() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const { t } = useI18n();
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
  const correctCount = questions.reduce(
    (n, q, i) => n + (attempt.answers[i] === q.correctIndex ? 1 : 0),
    0,
  );
  const answeredCount = attempt.answers.filter((a) => a !== null).length;
  const skipped = attempt.answers.length - answeredCount;
  const score = attempt.score ?? 0;
  const timeTakenSec = Math.round(
    ((attempt.submittedAt ?? attempt.endsAt) - attempt.startedAt) / 1000,
  );

  const grade =
    score >= 80
      ? { label: t.excellent, tone: "bg-chart-2/15 text-chart-2 border-chart-2/30" }
      : score >= 60
        ? { label: t.goodPass, tone: "bg-primary/10 text-primary border-primary/30" }
        : score >= 40
          ? { label: t.needsWork, tone: "bg-chart-3/15 text-chart-3 border-chart-3/30" }
          : { label: t.keepPracticing, tone: "bg-destructive/10 text-destructive border-destructive/30" };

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
            <p className="mt-5 text-6xl font-extrabold tracking-tight">{score}%</p>
            <p className="mt-2 text-muted-foreground">
              {correctCount} {t.of} {questions.length} {t.correctStat} · {exam.title}
            </p>

            <div className="mt-8 grid w-full max-w-md grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <p className="text-xl font-bold text-chart-2">{correctCount}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{t.correctStat}</p>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <p className="text-xl font-bold text-destructive">
                  {answeredCount - correctCount}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">{t.wrong}</p>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <p className="text-xl font-bold text-muted-foreground">{skipped}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{t.skipped}</p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
              <Button asChild className="gap-2">
                <Link to={`/exam/${exam._id}`}>
                  <RotateCcw className="size-4" />
                  {t.retakeExam}
                </Link>
              </Button>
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
        <h2 className="mt-10 text-xl font-semibold tracking-tight">{t.answerReview}</h2>
        <div className="mt-4 space-y-3">
          {questions.map((q, i) => {
            const chosen = attempt.answers[i];
            const isCorrect = chosen === q.correctIndex;
            return (
              <Card key={q._id} className="border-border/70 py-0">
                <CardContent className="py-5">
                  <div className="flex items-start gap-3">
                    {isCorrect ? (
                      <CheckCircle2 className="mt-1 size-5 shrink-0 text-chart-2" />
                    ) : (
                      <XCircle className="mt-1 size-5 shrink-0 text-destructive" />
                    )}
                    <div className="min-w-0 flex-1">                        <p className="font-medium leading-relaxed">
                        <span className="me-2 text-muted-foreground">{i + 1}.</span>
                        {q.prompt}
                      </p>

                      <div className="mt-3 space-y-1.5">
                        {q.options.map((opt, oi) => {
                          const isKey = oi === q.correctIndex;
                          const isChosen = oi === chosen;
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

                      {chosen === null && (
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
          })}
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
