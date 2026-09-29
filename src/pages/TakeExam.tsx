import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAccess } from "@/hooks/use-access";
import { useI18n, interpolate } from "@/i18n/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
import { ChevronLeft, ChevronRight, Flag, FlagOff, Send } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

const LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

function formatTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export default function TakeExam() {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const { hasAccess, state } = useAccess();
  const { t } = useI18n();
  const startAttempt = useMutation(api.exams.startAttempt);
  const [attemptId, setAttemptId] = useState<Id<"attempts"> | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

  const attempt = useQuery(
    api.exams.getAttempt,
    attemptId ? { attemptId } : "skip",
  );
  const examData = useQuery(
    api.exams.getExam,
    examId ? { examId: examId as Id<"exams"> } : "skip",
  );

  // Start the attempt exactly once on mount — only when the user has access.
  useEffect(() => {
    if (!examId || !state) return;
    if (!hasAccess) {
      navigate("/pricing", { replace: true });
      return;
    }
    let cancelled = false;
    startAttempt({ examId: examId as Id<"exams"> })
      .then((id) => {
        if (!cancelled) setAttemptId(id);
      })
      .catch((err) => {
        if (!cancelled) setStartError(err instanceof Error ? err.message : t.couldntStart);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId, state, hasAccess]);

  const [current, setCurrent] = useState(0);
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitAttempt = useMutation(api.exams.submitAttempt);
  const saveAnswer = useMutation(api.exams.saveAnswer);
  const submittedRef = useRef(false);

  const questions = examData?.questions;
  const answers = attempt?.answers;

  // Timer: derived from the authoritative endsAt, re-synced each tick.
  useEffect(() => {
    if (!attempt || attempt.status !== "in_progress") return;
    const tick = () => setRemaining(attempt.endsAt - Date.now());
    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [attempt]);

  const doSubmit = useCallback(async () => {
    if (submittedRef.current || !attemptId) return;
    submittedRef.current = true;
    setSubmitting(true);
    try {
      await submitAttempt({ attemptId });
      navigate(`/result/${attemptId}`, { replace: true });
    } catch {
      submittedRef.current = false;
      setSubmitting(false);
    }
  }, [attemptId, navigate, submitAttempt]);

  // Auto-submit when time runs out.
  useEffect(() => {
    if (remaining !== null && remaining <= 0 && attempt?.status === "in_progress") {
      void doSubmit();
    }
  }, [remaining, attempt, doSubmit]);

  const handleSelect = (choice: number | null) => {
    if (!attemptId || !attempt || attempt.status !== "in_progress") return;
    void saveAnswer({ attemptId, index: current, choice });
  };

  const answeredCount = useMemo(
    () => (answers ? answers.filter((a) => a !== null).length : 0),
    [answers],
  );

  // Redirect once the attempt has been submitted (also covers auto-submit).
  useEffect(() => {
    if (attempt?.status === "submitted" && attemptId) {
      navigate(`/result/${attemptId}`, { replace: true });
    }
  }, [attempt, attemptId, navigate]);

  if (startError) {
    const needsPass = startError.toLowerCase().includes("pass");
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <h1 className="text-2xl font-bold">{t.couldntStart}</h1>
        <p className="max-w-sm text-sm text-muted-foreground">{startError}</p>
        <div className="flex gap-2">
          {needsPass && (
            <Button asChild>
              <Link to="/pricing">{t.getSemesterPass}</Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/dashboard">{t.backToDashboard}</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!examData || !attempt || !questions || !answers) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <p className="text-sm text-muted-foreground">{t.preparingExam}</p>
          <p className="mt-1 text-xs text-muted-foreground/70">{t.dontRefresh}</p>
        </div>
      </div>
    );
  }

  const timeLow = remaining !== null && remaining < 5 * 60_000;
  const q = questions[current];

  return (
    <div className="min-h-screen bg-background">
      {/* Exam chrome */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{examData.exam.title}</p>
            <p className="text-xs text-muted-foreground">
              {interpolate(t.questionOf, { i: current + 1, n: questions.length })}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div
              className={
                timeLow
                  ? "rounded-lg bg-destructive/10 px-3.5 py-1.5 font-mono text-lg font-bold tabular-nums text-destructive"
                  : "rounded-lg bg-primary/10 px-3.5 py-1.5 font-mono text-lg font-bold tabular-nums text-primary"
              }
            >
              {remaining !== null ? formatTime(remaining) : "--:--"}
            </div>
            <Button size="sm" onClick={() => setConfirmSubmit(true)} className="gap-1.5">
              <Send className="size-3.5" />
              {t.submit}
            </Button>
          </div>
        </div>
        <Progress
          value={questions.length ? ((current + 1) / questions.length) * 100 : 0}
          className="h-1 rounded-none"
        />
      </header>

      <main className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_240px]">
        {/* Question card */}
        <div>
          <Card className="card-soft py-0">
            <CardContent className="py-6">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
                  {current + 1}
                </span>
                <div className="flex-1">
                  <p className="whitespace-pre-wrap text-[15px] font-medium leading-relaxed">
                    {q.prompt}
                  </p>
                  {flagged.has(current) && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-chart-3">
                      <Flag className="size-3.5" />
                      {t.flaggedForReview}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-6 space-y-2.5">
                {q.options.map((opt, oi) => {
                  const selected = answers[current] === oi;
                  return (
                    <button
                      key={oi}
                      type="button"
                      onClick={() => handleSelect(oi)}
                      className={
                        selected
                          ? "flex w-full items-center gap-3 rounded-xl border-2 border-primary bg-primary/5 px-4 py-3 text-left transition-colors"
                          : "flex w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-accent/50"
                      }
                    >
                      <span
                        className={
                          selected
                            ? "flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground"
                            : "flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-xs font-semibold text-muted-foreground"
                        }
                      >
                        {LETTERS[oi]}
                      </span>
                      <span className={selected ? "font-medium" : ""}>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {answers[current] !== null && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-4 text-muted-foreground"
                  onClick={() => handleSelect(null)}
                >
                  {t.clearAnswer}
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Prev / next */}
          <div className="mt-4 flex items-center justify-between">
            <Button
              variant="outline"
              onClick={() => setCurrent((c) => Math.max(0, c - 1))}
              disabled={current === 0}
              className="gap-1.5"
            >
              <ChevronLeft className="size-4" />
              {t.previous}
            </Button>
            {current < questions.length - 1 ? (
              <Button
                onClick={() => setCurrent((c) => Math.min(questions.length - 1, c + 1))}
                className="gap-1.5"
              >
                {t.next}
                <ChevronRight className="size-4" />
              </Button>
            ) : (
              <Button onClick={() => setConfirmSubmit(true)} className="gap-1.5">
                <Send className="size-4" />
                {t.finishExam}
              </Button>
            )}
          </div>
        </div>

        {/* Navigator sidebar */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card-soft p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">{t.navigator}</p>
              <span className="text-xs text-muted-foreground">
                {answeredCount}/{questions.length} {t.answered}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-6 gap-1.5 lg:grid-cols-5">
              {questions.map((_, i) => {
                const isAnswered = answers[i] !== null;
                const isFlagged = flagged.has(i);
                const isCurrent = i === current;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setCurrent(i)}
                    className={
                      isCurrent
                        ? "flex size-8 items-center justify-center rounded-md text-xs font-bold ring-2 ring-primary ring-offset-1 ring-offset-background"
                        : "flex size-8 items-center justify-center rounded-md text-xs font-semibold transition-colors"
                    }
                    style={
                      isCurrent
                        ? { backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }
                        : isAnswered
                          ? { backgroundColor: "color-mix(in oklab, var(--primary) 15%, transparent)", color: "var(--primary)" }
                          : { backgroundColor: "var(--muted)", color: "var(--muted-foreground)" }
                    }
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <Button
              variant="outline"
              size="sm"
              className="mt-3 w-full gap-1.5"
              onClick={() =>
                setFlagged((prev) => {
                  const next = new Set(prev);
                  if (next.has(current)) next.delete(current);
                  else next.add(current);
                  return next;
                })
              }
            >
              {flagged.has(current) ? (
                <>
                  <FlagOff className="size-3.5" />
                  {t.unflagQuestion}
                </>
              ) : (
                <>
                  <Flag className="size-3.5" />
                  {t.flagForReview}
                </>
              )}
            </Button>
          </div>
          <p className="mt-3 text-center text-xs text-muted-foreground">{t.autosaveHint}</p>
        </aside>
      </main>

      {/* Submit confirmation */}
      <AlertDialog open={confirmSubmit} onOpenChange={setConfirmSubmit}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.submitExamTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {interpolate(t.submitExamBody, {
                answered: answeredCount,
                total: questions.length,
                extra:
                  questions.length - answeredCount > 0
                    ? interpolate(t.submitExamSkippedSuffix, {
                        n: questions.length - answeredCount,
                      })
                    : "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.keepWorking}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void doSubmit()} disabled={submitting}>
              {submitting ? t.submitting : t.submitExamBtn}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
