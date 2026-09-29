import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
  const data = useQuery(
    api.exams.getResult,
    attemptId ? { attemptId: attemptId as Id<"attempts"> } : "skip",
  );

  if (data === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Loading results…</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <h1 className="text-2xl font-bold">Result not found</h1>
        <Button asChild variant="outline">
          <Link to="/dashboard">Back to dashboard</Link>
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
      ? { label: "Excellent", tone: "bg-chart-2/15 text-chart-2 border-chart-2/30" }
      : score >= 60
        ? { label: "Good pass", tone: "bg-primary/10 text-primary border-primary/30" }
        : score >= 40
          ? { label: "Needs work", tone: "bg-chart-3/15 text-chart-3 border-chart-3/30" }
          : { label: "Keep practicing", tone: "bg-destructive/10 text-destructive border-destructive/30" };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <img src={logo} alt="QuizHall" className="size-8 rounded-lg" />
            <span className="text-[17px] font-bold tracking-tight">QuizHall</span>
          </Link>
          <Button asChild variant="outline" size="sm" className="gap-2">
            <Link to="/dashboard">
              <ArrowLeft className="size-4" />
              Dashboard
            </Link>
          </Button>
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
              {correctCount} of {questions.length} correct · {exam.title}
            </p>

            <div className="mt-8 grid w-full max-w-md grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <p className="text-xl font-bold text-chart-2">{correctCount}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Correct</p>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <p className="text-xl font-bold text-destructive">
                  {answeredCount - correctCount}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">Wrong</p>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <p className="text-xl font-bold text-muted-foreground">{skipped}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Skipped</p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
              <Button asChild className="gap-2">
                <Link to={`/exam/${exam._id}`}>
                  <RotateCcw className="size-4" />
                  Retake exam
                </Link>
              </Button>
              <Button asChild variant="outline" className="gap-2">
                <Link to="/dashboard">
                  <Home className="size-4" />
                  Dashboard
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Review */}
        <h2 className="mt-10 text-xl font-semibold tracking-tight">Answer review</h2>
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
                    <div className="min-w-0 flex-1">
                      <p className="font-medium leading-relaxed">
                        <span className="mr-2 text-muted-foreground">{i + 1}.</span>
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
                                <span className="ml-auto text-xs font-semibold text-chart-2">
                                  Correct answer
                                </span>
                              )}
                              {isChosen && !isKey && (
                                <span className="ml-auto text-xs font-semibold text-destructive">
                                  Your answer
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {chosen === null && (
                        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Circle className="size-3" />
                          You skipped this question.
                        </p>
                      )}

                      {q.explanation && (
                        <div className="mt-3 rounded-lg border border-border/60 bg-muted/40 px-3.5 py-2.5 text-sm leading-relaxed text-muted-foreground">
                          <span className="font-semibold text-foreground">Explanation: </span>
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
          Time used: {Math.floor(timeTakenSec / 60)}m {timeTakenSec % 60}s of{" "}
          {exam.durationMinutes}m
        </div>
      </main>
    </div>
  );
}
