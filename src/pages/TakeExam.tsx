import { useMutation, useQuery } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import { useAccess } from "@/hooks/use-access";
import { useI18n, interpolate } from "@/i18n/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  ChevronLeft,
  ChevronRight,
  Circle,
  CheckCircle2,
  Flag,
  FlagOff,
  Gauge,
  Grid3x3,
  LogOut,
  Send,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"] as const;

function formatTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Option display order: identity, or a seeded shuffle baked per attempt. */
function optionOrder(len: number, shuffle: boolean, seed: number): number[] {
  const arr = Array.from({ length: len }, (_, i) => i);
  if (!shuffle) return arr;
  // Deterministic per (seed, length) so refreshes keep the same order.
  let s = seed;
  const rand = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function TakeExam() {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const { hasAccess, state } = useAccess();
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const retryWrongParam = searchParams.get("retryWrong");
  const startAttempt = useMutation(api.exams.startAttempt);
  const [attemptId, setAttemptId] = useState<Id<"attempts"> | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

  const attempt = useQuery(api.exams.getAttempt, attemptId ? { attemptId } : "skip");
  const examData = useQuery(
    api.exams.getExam,
    examId ? { examId: examId as Id<"exams"> } : "skip",
  );

  // Start the attempt exactly once per mount. Depends only on stable
  // primitives — the raw access-state object refetches constantly and would
  // re-fire this effect (and re-call startAttempt) on every mutation.
  const signedIn = !!state?.signedIn;
  useEffect(() => {
    if (!examId || !signedIn) return;
    if (!hasAccess) {
      navigate("/pricing", { replace: true });
      return;
    }
    let cancelled = false;
    const questionIds = retryWrongParam
      ? (retryWrongParam.split(",").filter(Boolean) as Id<"questions">[])
      : undefined;
    startAttempt({ examId: examId as Id<"exams">, questionIds })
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
  }, [examId, signedIn, hasAccess]);

  const [current, setCurrent] = useState(0);
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitAttempt = useMutation(api.exams.submitAttempt);
  const saveAnswer = useMutation(api.exams.saveAnswer);
  const submittedRef = useRef(false);
  const warned5 = useRef(false);
  const warned1 = useRef(false);

  const settings = examData?.exam?.settings ?? {};
  const viewMode = settings.viewMode ?? "slide";
  const instantFeedback = settings.instantFeedback === true;
  const timerOn = settings.timerEnabled !== false;

  const questions = examData?.questions as Doc<"questions">[] | undefined;
  const answers = attempt?.answers;
  const answerSets = attempt?.answerSets;
  const perQuestion = attempt?.perQuestion;

  // Timer: derived from the authoritative endsAt, re-synced each tick.
  useEffect(() => {
    if (!attempt || attempt.status !== "in_progress" || !timerOn) {
      setRemaining(null);
      return;
    }
    const tick = () => setRemaining(attempt.endsAt - Date.now());
    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [attempt, timerOn]);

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

  // Warnings at 5 min and 1 min.
  useEffect(() => {
    if (remaining === null || attempt?.status !== "in_progress") return;
    if (remaining <= 5 * 60_000 && remaining > 60_000 && !warned5.current) {
      warned5.current = true;
      toast.warning(t.timeAlmost5);
    }
    if (remaining <= 60_000 && !warned1.current) {
      warned1.current = true;
      toast.warning(t.timeAlmost1);
    }
  }, [remaining, attempt, t]);

  // Which options the current question has selected (multi or single).
  const selectionFor = (i: number): number[] => {
    if (!answerSets) {
      const a = answers?.[i];
      return a == null || a < 0 ? [] : [a];
    }
    return answerSets[i] ?? [];
  };

  const handleSingle = (index: number, choice: number | null) => {
    if (!attemptId || !attempt || attempt.status !== "in_progress") return;
    void saveAnswer({ attemptId, index, choice });
  };

  const handleToggleMulti = (index: number, choice: number) => {
    if (!attemptId || !attempt || attempt.status !== "in_progress") return;
    const cur = selectionFor(index);
    const next = cur.includes(choice) ? cur.filter((c) => c !== choice) : [...cur, choice].sort((a, b) => a - b);
    void saveAnswer({ attemptId, index, choices: next });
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
        <h1 className="text-2xl font-extrabold">{t.couldntStart}</h1>
        <p className="max-w-sm text-sm text-muted-foreground">{startError}</p>
        <div className="mt-2 flex gap-2">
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
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.1, repeat: Infinity, ease: "linear" }}
          className="size-10 rounded-full border-[3px] border-primary/20 border-t-primary"
        />
        <div className="text-center">
          <p className="text-sm font-semibold">{t.preparingExam}</p>
          <p className="mt-1 text-xs text-muted-foreground/70">{t.dontRefresh}</p>
        </div>
      </div>
    );
  }

  const timeLow = remaining !== null && remaining < 60_000;
  const timeWarn = remaining !== null && remaining < 5 * 60_000;
  const seed = attempt.startedAt;
  const q = questions[current];
  const order = optionOrder(q.options.length, settings.shuffleOptions === true, seed + current * 7);
  const selected = selectionFor(current);

  const hasMulti = questions.some((qq) => qq.multi === true);
  const instantResult = instantFeedback && perQuestion?.[current];

  const navigator = (
    <aside className="lg:sticky lg:top-24 lg:self-start">
      <div className="card-soft overflow-hidden p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-sm font-bold">
            <Grid3x3 className="size-4 text-primary" />
            {t.navigator}
          </p>
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
            {interpolate(t.answeredOfTotal, { answered: answeredCount, total: questions.length })}
          </span>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <motion.div
            className="h-full rounded-full grad-bg"
            initial={false}
            animate={{ width: `${questions.length ? (answeredCount / questions.length) * 100 : 0}%` }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          />
        </div>

        <div className="mt-4 grid grid-cols-6 gap-1.5 lg:grid-cols-5">
          {questions.map((_, i) => {
            const answered = selectionFor(i).length > 0;
            const isFlagged = flagged.has(i);
            const isCurrent = i === current;
            return (
              <button
                key={i}
                type="button"
                aria-label={interpolate(t.jumpToQuestion, { n: i + 1 })}
                onClick={() => setCurrent(i)}
                className={
                  isCurrent
                    ? "flex size-8 items-center justify-center rounded-lg text-xs font-extrabold text-white grad-bg shadow-[0_6px_16px_-8px_var(--primary)] transition-transform hover:scale-105"
                    : "flex size-8 items-center justify-center rounded-lg text-xs font-semibold transition-all duration-200 hover:scale-105 " +
                      (answered
                        ? "bg-primary/12 text-primary"
                        : isFlagged
                          ? "bg-chart-3/20 text-chart-3"
                          : "bg-muted text-muted-foreground hover:bg-accent")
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
          className={
            flagged.has(current)
              ? "mt-4 w-full gap-1.5 border-chart-3/40 bg-chart-3/10 text-chart-3 hover:bg-chart-3/15 hover:text-chart-3"
              : "mt-4 w-full gap-1.5"
          }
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
      <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
        {t.autosaveHint}
      </p>
    </aside>
  );

  return (
    <div className="relative min-h-screen bg-background">
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div
          className={
            timeLow
              ? "blob -top-32 end-[-12rem] size-[32rem] bg-destructive/25"
              : timeWarn
                ? "blob -top-32 end-[-12rem] size-[32rem] bg-chart-3/25"
                : "blob -top-32 end-[-12rem] size-[32rem] bg-primary/20"
          }
        />
      </div>
      {/* Exam chrome */}
      <header className="sticky top-0 z-40 border-b border-border/60 glass">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 shrink-0 text-muted-foreground"
              onClick={() => setConfirmQuit(true)}
              aria-label={t.leaveExam}
            >
              <LogOut className="size-4 rtl:-scale-x-100" />
            </Button>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{examData.exam?.title}</p>
              <p className="text-xs text-muted-foreground">
                {interpolate(t.questionOf, { i: current + 1, n: questions.length })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {timerOn && (
              <div
                className={
                  timeLow
                    ? "animate-pulse rounded-xl bg-destructive/12 px-3.5 py-1.5 font-mono text-lg font-bold tabular-nums text-destructive ring-1 ring-destructive/25"
                    : timeWarn
                      ? "rounded-xl bg-chart-3/12 px-3.5 py-1.5 font-mono text-lg font-bold tabular-nums text-chart-3 ring-1 ring-chart-3/25"
                      : "rounded-xl bg-primary/10 px-3.5 py-1.5 font-mono text-lg font-bold tabular-nums text-primary ring-1 ring-primary/20"
                }
                title={t.timeLeftLabel}
              >
                {remaining !== null ? formatTime(remaining) : "--:--"}
              </div>
            )}
            <Button size="sm" onClick={() => setConfirmSubmit(true)} className="gap-1.5">
              <Send className="size-3.5" />
              {t.submit}
            </Button>
          </div>
        </div>
        <div className="h-1 w-full bg-muted">
          <motion.div
            className="h-full grad-bg"
            initial={false}
            animate={{
              width: `${questions.length ? ((current + 1) / questions.length) * 100 : 0}%`,
            }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          />
        </div>
      </header>

      <main className="relative z-10 mx-auto grid w-full max-w-5xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_250px]">
        <div>
          {viewMode === "slide" ? (
            /* ------------------------------ slide view */
            <AnimatePresence mode="wait">
              <motion.div
                key={current}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.25, ease: [0.21, 0.47, 0.32, 0.98] }}
              >
            <Card className="card-soft overflow-hidden py-0">
              <div className="flex items-center justify-between gap-3 border-b border-border/60 bg-gradient-to-r from-primary/8 to-chart-4/8 px-5 py-3">
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <Gauge className="size-3.5" />
                  {interpolate(t.questionOf, { i: current + 1, n: questions.length })}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setFlagged((prev) => {
                      const next = new Set(prev);
                      if (next.has(current)) next.delete(current);
                      else next.add(current);
                      return next;
                    })
                  }
                  className={
                    flagged.has(current)
                      ? "flex items-center gap-1.5 rounded-full bg-chart-3/15 px-2.5 py-1 text-xs font-semibold text-chart-3 transition-colors"
                      : "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/60"
                  }
                >
                  {flagged.has(current) ? (
                    <FlagOff className="size-3.5" />
                  ) : (
                    <Flag className="size-3.5" />
                  )}
                  {flagged.has(current) ? t.flaggedForReview : t.flagForReview}
                </button>
              </div>
              <CardContent className="py-6">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-chart-4 text-sm font-extrabold text-white shadow-[0_8px_20px_-10px_rgba(16,24,40,0.8)]">
                    {current + 1}
                  </span>
                  <div className="flex-1">
                    <p className="whitespace-pre-wrap text-[15px] font-medium leading-relaxed">{q.prompt}</p>
                    {q.multi === true && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-chart-4">
                        <Sparkles className="size-3.5" />
                        {t.typeMultiple}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-6 space-y-2.5">
                  {order.map((oi) => {
                    const isSel = selected.includes(oi);
                    const revealed =
                      instantResult != null &&
                      (settings.gradingMode !== "strict" || true);
                    const isKey =
                      revealed &&
                      (q.multi
                        ? (q.correctIndexes ?? [q.correctIndex]).includes(oi)
                        : oi === q.correctIndex);
                    const isWrongPick = revealed && isSel && !isKey;
                    return (
                      <label
                        key={oi}
                        className={
                          isKey
                            ? "flex w-full cursor-pointer items-center gap-3 rounded-xl border-2 border-chart-2 bg-chart-2/10 px-4 py-3 transition-all"
                            : isWrongPick
                              ? "flex w-full cursor-pointer items-center gap-3 rounded-xl border-2 border-destructive bg-destructive/10 px-4 py-3 transition-all"
                              : isSel
                                ? "flex w-full cursor-pointer items-center gap-3 rounded-xl border-2 border-primary bg-gradient-to-r from-primary/12 to-primary/5 px-4 py-3 shadow-[0_10px_30px_-20px_var(--primary)] transition-all"
                                : "flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 transition-all hover:-translate-y-px hover:border-primary/40 hover:bg-accent/40 hover:shadow-md"
                        }
                        onClick={(e) => {
                          e.preventDefault();
                          if (instantResult != null) return; // locked after feedback
                          q.multi === true ? handleToggleMulti(current, oi) : handleSingle(current, oi);
                        }}
                      >
                        {q.multi === true ? (
                          <Checkbox checked={isSel} tabIndex={-1} className="pointer-events-none" />
                        ) : (
                          <span
                            className={
                              isSel
                                ? "flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground"
                                : "flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-xs font-semibold text-muted-foreground"
                            }
                          >
                            {LETTERS[oi]}
                          </span>
                        )}
                        <span className={isSel ? "font-medium" : ""}>{q.options[oi]}</span>
                        {isKey && <CheckCircle2 className="ms-auto size-4 shrink-0 text-chart-2" />}
                        {isWrongPick && <XCircle className="ms-auto size-4 shrink-0 text-destructive" />}
                      </label>
                    );
                  })}
                </div>

                {/* Instant feedback panel */}
                {instantResult && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className={
                      instantResult.status === "correct"
                        ? "mt-4 flex items-start gap-2.5 rounded-xl border border-chart-2/40 bg-chart-2/10 px-4 py-3 text-sm"
                        : instantResult.status === "partial"
                          ? "mt-4 flex items-start gap-2.5 rounded-xl border border-chart-3/40 bg-chart-3/10 px-4 py-3 text-sm"
                          : "mt-4 flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm"
                    }
                  >
                    {instantResult.status === "correct" ? (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-chart-2" />
                    ) : instantResult.status === "partial" ? (
                      <Circle className="mt-0.5 size-4 shrink-0 text-chart-3" />
                    ) : (
                      <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                    )}
                    <div>
                      <p className="font-bold">
                        {instantResult.status === "correct"
                          ? t.instantCorrect
                          : instantResult.status === "partial"
                            ? t.instantPartial
                            : t.instantWrong}
                      </p>
                      {q.explanation && (
                        <p className="mt-1 text-muted-foreground">
                          <span className="font-semibold text-foreground">{t.explanation} </span>
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}

                {selected.length > 0 && instantResult == null && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-4 gap-1.5 text-muted-foreground"
                    onClick={() => handleSingle(current, null)}
                  >
                    <Circle className="size-3.5" />
                    {t.clearAnswer}
                  </Button>
                )}
              </CardContent>
            </Card>
              </motion.div>
            </AnimatePresence>
          ) : (
            /* ------------------------------ list view */
            <div className="space-y-4">
              {questions.map((qq, i) => {
                const sel = selectionFor(i);
                const ord = optionOrder(qq.options.length, settings.shuffleOptions === true, seed + i * 7);
                return (
                  <Card key={qq._id} className="card-lift py-0" id={`q-${i}`}>
                    <CardContent className="py-5">
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white ${
                            sel.length > 0 ? "grad-bg" : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {i + 1}
                        </span>
                        <div className="flex-1">
                          <p className="whitespace-pre-wrap text-[15px] font-medium leading-relaxed">
                            {qq.prompt}
                          </p>
                          {qq.multi === true && (
                            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-chart-4">
                              <Sparkles className="size-3.5" />
                              {t.typeMultiple}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="mt-4 space-y-2.5">
                        {ord.map((oi) => {
                          const isSel = sel.includes(oi);
                          return (
                            <label
                              key={oi}
                              className={
                                isSel
                                  ? "flex w-full cursor-pointer items-center gap-3 rounded-xl border-2 border-primary bg-gradient-to-r from-primary/12 to-primary/5 px-4 py-3 transition-all"
                                  : "flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 transition-all hover:-translate-y-px hover:border-primary/40 hover:bg-accent/40 hover:shadow-md"
                              }
                              onClick={(e) => {
                                e.preventDefault();
                                qq.multi === true ? handleToggleMulti(i, oi) : handleSingle(i, oi);
                              }}
                            >
                              {qq.multi === true ? (
                                <Checkbox checked={isSel} tabIndex={-1} className="pointer-events-none" />
                              ) : (
                                <span
                                  className={
                                    isSel
                                      ? "flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground"
                                      : "flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-xs font-semibold text-muted-foreground"
                                  }
                                >
                                  {LETTERS[oi]}
                                </span>
                              )}
                              <span className={isSel ? "font-medium" : ""}>{qq.options[oi]}</span>
                            </label>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Prev / next (slide mode only) */}
          {viewMode === "slide" && (
            <div className="mt-5 flex items-center justify-between gap-3">
              <Button
                variant="outline"
                onClick={() => setCurrent((c) => Math.max(0, c - 1))}
                disabled={current === 0}
                className="gap-1.5"
              >
                <ChevronLeft className="size-4 rtl:-scale-x-100" />
                {t.previous}
              </Button>
              <div className="no-scrollbar flex max-w-[45%] items-center gap-1.5 overflow-x-auto px-1 py-1">
                {/* Dot navigation */}
                {questions.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={interpolate(t.jumpToQuestion, { n: i + 1 })}
                    onClick={() => setCurrent(i)}
                    className={
                      i === current
                        ? "h-2.5 w-6 rounded-full grad-bg transition-all"
                        : selectionFor(i).length > 0
                          ? "size-2.5 shrink-0 rounded-full bg-primary/45 transition-all hover:bg-primary/70"
                          : "size-2.5 shrink-0 rounded-full bg-muted-foreground/30 transition-all hover:bg-muted-foreground/60"
                    }
                  />
                ))}
              </div>
              {current < questions.length - 1 ? (
                <Button
                  onClick={() => setCurrent((c) => Math.min(questions.length - 1, c + 1))}
                  className="gap-1.5"
                >
                  {t.next}
                  <ChevronRight className="size-4 rtl:-scale-x-100" />
                </Button>
              ) : (
                <Button onClick={() => setConfirmSubmit(true)} className="gap-1.5">
                  <Send className="size-4" />
                  {t.finishExam}
                </Button>
              )}
            </div>
          )}
          {viewMode === "list" && (
            <div className="mt-6 flex justify-center">
              <Button onClick={() => setConfirmSubmit(true)} size="lg" className="h-12 gap-2 px-8">
                <Send className="size-4" />
                {t.finishExam}
              </Button>
            </div>
          )}
        </div>

        {navigator}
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
                    ? interpolate(t.submitExamSkippedSuffix, { n: questions.length - answeredCount })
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

      {/* Quit confirmation */}
      <AlertDialog open={confirmQuit} onOpenChange={setConfirmQuit}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.quitExamTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.quitExamBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.stayOnExam}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => navigate("/dashboard", { replace: true })}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t.leaveExam}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Multi-answer note (rendered once per exam run) */}
      {hasMulti && <span className="hidden">{t.multiSelectNote}</span>}
    </div>
  );
}
