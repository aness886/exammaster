import { useMutation, useQuery } from "convex/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import { useAccess } from "@/hooks/use-access";
import { useI18n, interpolate } from "@/i18n/i18n";
import { Button } from "@/components/ui/button";
import { EmptyShelfArt, EmptyState } from "@/components/Illustrations";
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
  Cloud,
  CloudCheck,
  Flag,
  FlagOff,
  Gauge,
  Grid3x3,
  GraduationCap,
  Keyboard,
  LogOut,
  Send,
  Sparkles,
  Undo2,
  CircleX,
  ArrowRight,
  Bookmark,
  Check,
  CheckCheck,
  Compass,
  CreditCard,
  History,
  Library,
  Mail,
  MessageCircle,
  Phone,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookmarkButton } from "@/components/BookmarkButton";
import { LoadingScreen } from "@/components/LoadingScreen";
import { cachePaper, readCachedPaper, type CachedPaper } from "@/lib/offline-paper";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { gradeQuestion } from "@/lib/grading";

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
  const { examId, mock } = useParams<{ examId?: string; mock?: string }>();
  const navigate = useNavigate();
  const { hasAccess, state } = useAccess();
  const { t, dir } = useI18n();
  const [searchParams] = useSearchParams();
  const retryWrongParam = searchParams.get("retryWrong");
  // "practice" runs untimed with instant feedback; "exam" is the real thing.
  const runMode: "exam" | "practice" = searchParams.get("mode") === "practice" ? "practice" : "exam";
  // Tutor mode: a practice run restricted to the questions the student missed.
  const tutorMode = runMode === "practice" && searchParams.get("tutor") === "1";
  // Start-screen choices, snapshotted on the attempt by startAttempt.
  const viewParam = searchParams.get("view") === "list" ? "list" : "slide";
  const clockParam: "countdown" | "stopwatch" =
    searchParams.get("clock") === "countdown" ? "countdown" : "stopwatch";
  // "Continue" from the exam page: hand the existing run back untouched.
  const resumeParam = searchParams.get("resume");
  // Opt-in focus mode from the start dialog.
  const focusParam = searchParams.get("focus") === "1";
  const minsParam = Number(searchParams.get("mins") ?? "") || undefined;
  // Student's start-dialog choice for exam runs: corrections after each answer.
  const fbParam = searchParams.get("fb") === "instant";
  // A concours run is addressed by its attempt id instead of an exam id, and is
  // already started, so nothing to create here.
  const mockAttemptId = mock ?? null;
  const startAttempt = useMutation(api.quality.startAttempt);
  const saveConfidence = useMutation(api.quality.saveConfidence);
  const confirmQuestion = useMutation(api.quality.confirmQuestion);
  const saveCursor = useMutation(api.quality.saveCursor);
  const [attemptId, setAttemptId] = useState<Id<"attempts"> | null>(
    (mockAttemptId as Id<"attempts"> | null) ?? null,
  );
  const [startError, setStartError] = useState<string | null>(null);

  const attempt = useQuery(api.quality.getAttempt, attemptId ? { attemptId } : "skip");
  // Student view: the paper without the answer keys.
  const examData = useQuery(
    api.quality.getStudentExam,
    examId && !mockAttemptId ? { examId: examId as Id<"exams"> } : "skip",
  );
  const mockPaper = useQuery(
    api.mock.getAttemptPaper,
    mockAttemptId ? { attemptId: mockAttemptId as Id<"attempts"> } : "skip",
  );
  // Keys are only ever released for questions answered AND confirmed via the
  // confirm button when the run has instant correction.
  const practiceKeys = useQuery(
    api.quality.getPracticeKeys,
    attemptId ? { attemptId } : "skip",
  );

  // Start the attempt exactly once per mount. Depends only on stable
  // primitives — the raw access-state object refetches constantly and would
  // re-fire this effect (and re-call startAttempt) on every mutation.
  const signedIn = !!state?.signedIn;
  useEffect(() => {
    if (!examId || !signedIn || mockAttemptId) return;
    if (!hasAccess) {
      navigate("/pricing", { replace: true });
      return;
    }
    let cancelled = false;
    const questionIds = retryWrongParam
      ? (retryWrongParam.split(",").filter(Boolean) as Id<"questions">[])
      : undefined;
    startAttempt({
      examId: examId as Id<"exams">,
      questionIds,
      mode: runMode,
      viewMode: runMode === "exam" && !resumeParam ? viewParam : undefined,
      timeMode: runMode === "exam" && !resumeParam ? clockParam : undefined,
      limitMinutes: runMode === "exam" && !resumeParam ? minsParam : undefined,
      instantFeedback: runMode === "exam" && !resumeParam ? fbParam : undefined,
      resumeAttemptId: resumeParam ? (resumeParam as Id<"attempts">) : undefined,
    })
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
  const [reviewOpen, setReviewOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  // Per-device exam-screen preferences (visual only, attempt data untouched).
  const [hideClock, setHideClock] = useState(() => localStorage.getItem("qp:hideClock") === "1");
  const [confirmOnlyUnanswered, setConfirmOnlyUnanswered] = useState(
    () => localStorage.getItem("qp:confirmSubmit") === "1",
  );
  const [reading, setReading] = useState(() => localStorage.getItem("qp:reading") ?? "");
  const reduceMotion = useReducedMotion();
  const [remaining, setRemaining] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [paletteFilter, setPaletteFilter] = useState<"all" | "unanswered" | "flagged">("all");
  // Undo stack: [questionIndex, previousSelection] entries, newest last.
  const [undoStack, setUndoStack] = useState<{ index: number; prev: number[] }[]>([]);
  const submitAttempt = useMutation(api.quality.submitAttempt);
  const saveAnswer = useMutation(api.quality.saveAnswer);
  const submittedRef = useRef(false);
  const warned5 = useRef(false);
  const warned1 = useRef(false);

  const settings = (mockAttemptId ? mockPaper?.settings : examData?.exam?.settings) ?? {};
  // The attempt's snapshot wins; fall back to the exam defaults.
  const viewMode =
    (attempt?.viewMode as "slide" | "list" | undefined) ?? settings.viewMode ?? "slide";
  const instantFeedback = settings.instantFeedback === true;
  // Exam runs always deal a fresh option order, seeded from the attempt's own
  // startedAt so a new run is reshuffled.
  const shuffleOptions = runMode === "exam" ? true : settings.shuffleOptions === true;
  // "stopwatch" counts the elapsed time up and never auto-submits.
  const timeMode = (attempt?.timeMode as "countdown" | "stopwatch" | undefined) ?? clockParam;
  const stopwatch = timeMode === "stopwatch";

  let questions = (
    mockAttemptId ? mockPaper?.questions : examData?.questions
  ) as Doc<"questions">[] | undefined;
  // An exam run deals the attempt's own (possibly shuffled or subset) paper:
  // answers, confirms and instant keys are all keyed by position in
  // attempt.questionIds, so the display array must follow that same order.
  const attemptIds = attempt?.questionIds;
  if (!mockAttemptId && attemptIds && attemptIds.length > 0 && questions) {
    const byId = new Map(questions.map((q) => [String(q._id), q]));
    const ordered = attemptIds
      .map((id) => byId.get(String(id)))
      .filter(Boolean) as typeof questions;
    if (ordered.length > 0) questions = ordered;
  }
  const paperTitle = mockAttemptId ? mockPaper?.title : examData?.exam?.title;

  // ---------------------------------------------------------- focus mode
  // Opt-in exam discipline: fullscreen, a visible tab-switch counter and no
  // copy/paste. It never blocks answering — it only records and warns.
  const [focusMode, setFocusMode] = useState(focusParam);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [questionMs, setQuestionMs] = useState(0);
  const [offlineCopy, setOfflineCopy] = useState<CachedPaper | null>(null);

  // Cache the paper so a dropped connection doesn't lose the run.
  useEffect(() => {
    if (!attemptId || !questions || questions.length === 0) return;
    void cachePaper({
      id: attemptId,
      title: paperTitle ?? "",
      savedAt: Date.now(),
      questions: questions.map((q) => ({
        _id: q._id as string,
        prompt: q.prompt,
        options: q.options,
        multi: q.multi === true,
      })),
    });
  }, [attemptId, questions, paperTitle]);

  // Fall back to the cached copy if the network can't deliver the paper.
  useEffect(() => {
    if (questions && questions.length > 0) {
      setOfflineCopy(null);
      return;
    }
    if (!attemptId) return;
    let cancelled = false;
    void readCachedPaper(attemptId).then((cached) => {
      if (!cancelled && cached) setOfflineCopy(cached);
    });
    return () => {
      cancelled = true;
    };
  }, [questions, attemptId]);

  // Tab switches + per-question dwell time while the run is live.
  useEffect(() => {
    if (attempt?.status !== "in_progress") return;
    const onVisibility = () => {
      if (document.hidden) setTabSwitches((n) => n + 1);
    };
    document.addEventListener("visibilitychange", onVisibility);
    const startedAt = Date.now();
    const tick = setInterval(() => setQuestionMs(Date.now() - startedAt), 1000);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      clearInterval(tick);
    };
  }, [attempt?.status, current, focusMode]);

  // Focus mode also asks for fullscreen and blocks copy/paste in the paper.
  useEffect(() => {
    if (!focusMode) return;
    const block = (e: ClipboardEvent) => e.preventDefault();
    document.addEventListener("copy", block);
    document.addEventListener("cut", block);
    document.addEventListener("paste", block);
    return () => {
      document.removeEventListener("copy", block);
      document.removeEventListener("cut", block);
      document.removeEventListener("paste", block);
    };
  }, [focusMode]);

  const exitFocus = () => {
    setFocusMode(false);
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
  };
  const answers = attempt?.answers;
  const answerSets = attempt?.answerSets;

  // ------------------------------------------------------------- navigation
  const maxIndex = (questions?.length ?? 1) - 1;
  const maxIndexRef = useRef(maxIndex);
  maxIndexRef.current = maxIndex;

  /** Navigate, clamped to the paper. Persists the view for refreshes. */
  const goTo = useCallback(
    (i: number) => {
      const next = Math.max(0, Math.min(maxIndexRef.current, i));
      setCurrent(next);
      if (attemptId) void saveCursor({ attemptId, index: next });
    },
    [attemptId, saveCursor],
  );

  // Reopen the run on the question the student was viewing: seed the view
  // once per mount from the stored cursor (later attempt updates must not
  // yank the current question).
  const seededRef = useRef(false);
  useEffect(() => {
    if (!attempt || seededRef.current) return;
    seededRef.current = true;
    if (typeof attempt.cursor === "number" && attempt.cursor > 0) setCurrent(attempt.cursor);
  }, [attempt]);

  useEffect(() => {
    if (current > maxIndex) setCurrent(maxIndex);
  }, [current, maxIndex]);

  // Timer: either a countdown to the stamped endsAt, or a stopwatch counting
  // the elapsed time up from startedAt (ticking every second).
  const startedAt = attempt?.startedAt;
  useEffect(() => {
    if (!attempt || attempt.status !== "in_progress" || !startedAt) {
      setRemaining(null);
      return;
    }
    const tick = () =>
      setRemaining(
        stopwatch ? Date.now() - startedAt : Math.max(0, attempt.endsAt - Date.now()),
      );
    tick();
    const interval = setInterval(tick, stopwatch ? 250 : 500);
    return () => clearInterval(interval);
  }, [attempt, startedAt, stopwatch]);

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

  // Preference setters keep localStorage in step with the state mirrors.
  const changeHideClock = (next: boolean) => {
    setHideClock(next);
    if (next) localStorage.setItem("qp:hideClock", "1");
    else localStorage.removeItem("qp:hideClock");
  };
  const changeConfirmUnanswered = (next: boolean) => {
    setConfirmOnlyUnanswered(next);
    if (next) localStorage.setItem("qp:confirmSubmit", "1");
    else localStorage.removeItem("qp:confirmSubmit");
  };
  const applyReading = (mode: string) => {
    setReading(mode);
    if (mode) localStorage.setItem("qp:reading", mode);
    else localStorage.removeItem("qp:reading");
  };

  // "Confirm before submitting": either always (default) or only when unanswered remain.
  const requestSubmit = () => {
    const unanswered = (questions ?? []).length - answeredCount;
    if (confirmOnlyUnanswered && unanswered === 0) void doSubmit();
    else setConfirmSubmit(true);
  };

  // Auto-submit when the countdown reaches zero (never for a stopwatch).
  useEffect(() => {
    if (
      !stopwatch &&
      remaining !== null &&
      remaining <= 0 &&
      attempt?.status === "in_progress"
    ) {
      void doSubmit();
    }
  }, [remaining, attempt, doSubmit, stopwatch]);

  // Warnings at 5 min and 1 min.
  useEffect(() => {
    if (stopwatch || remaining === null || attempt?.status !== "in_progress") return;
    if (remaining <= 5 * 60_000 && remaining > 60_000 && !warned5.current) {
      warned5.current = true;
      toast.warning(t.timeAlmost5);
    }
    if (remaining <= 60_000 && !warned1.current) {
      warned1.current = true;
      toast.warning(t.timeAlmost1);
    }
  }, [remaining, attempt, t, stopwatch]);

  // Optimistic local selections: shown instantly on click; server write follows.
  const [optimistic, setOptimistic] = useState<Record<number, number[]>>({});

  // Which options the current question has selected (multi or single).
  const selectionFor = (i: number): number[] => {
    if (optimistic[i]) return optimistic[i];
    if (!answerSets) {
      const a = answers?.[i];
      return a == null || a < 0 ? [] : [a];
    }
    return answerSets[i] ?? [];
  };

  /** Writes an answer and flips the "Saving… / Saved" indicator. */
  const persist = (index: number, payload: { choice?: number | null; choices?: number[] }) => {
    if (!attemptId) return;
    setSaving(true);
    void saveAnswer({ attemptId, index, ...payload })
      .then(() => setSavedAt(Date.now()))
      .catch(() => toast.error(t.saveFailed))
      .finally(() => setSaving(false));
  };

  // A confirmed question is locked — its answer cannot change afterwards.
  const confirmedAt = (i: number) => attempt?.confirmed?.[i] === true;

  const handleSingle = (index: number, choice: number | null) => {
    if (!attemptId || !attempt || attempt.status !== "in_progress") return;
    if (confirmedAt(index)) return;
    setOptimistic((m) => ({ ...m, [index]: choice == null ? [] : [choice] }));
    persist(index, { choice });
  };

  const handleToggleMulti = (index: number, choice: number) => {
    if (!attemptId || !attempt || attempt.status !== "in_progress") return;
    if (confirmedAt(index)) return;
    const cur = selectionFor(index);
    const next = cur.includes(choice)
      ? cur.filter((c) => c !== choice)
      : [...cur, choice].sort((a, b) => a - b);
    setOptimistic((m) => ({ ...m, [index]: next }));
    persist(index, { choices: next });
  };

  const toggleFlag = (index: number) =>
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  const setConfidence = (index: number, value: "sure" | "guess") => {
    if (!attemptId || !attempt || attempt.status !== "in_progress") return;
    void saveConfidence({ attemptId, index, confidence: value });
  };

  // Locks the answer in and flips the instant-correction gate for this
  // question; sûr/Devine stay pure metadata.
  const confirmCurrent = (index: number) => {
    if (!attemptId || !attempt || attempt.status !== "in_progress") return;
    void confirmQuestion({ attemptId, index });
  };

  const undoLast = () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) {
      toast.info(t.nothingToUndo);
      return;
    }
    if (confirmedAt(last.index)) return;
    const isMulti = questions?.[last.index]?.multi === true;
    const restore =
      last.prev.length === 0
        ? { choice: null as null }
        : isMulti
          ? { choices: last.prev }
          : { choice: last.prev[0] ?? null };
    persist(last.index, restore);
    setOptimistic((m) => ({ ...m, [last.index]: [...last.prev] }));
    setUndoStack((s) => s.slice(0, -1));
    setCurrent(last.index);
  };

  /** Record the previous selection before a change so it can be undone. */
  const pushUndo = (index: number) =>
    setUndoStack((s) => [...s.slice(-49), { index, prev: selectionFor(index) }]);

  const answeredCount = useMemo(
    () => (answers ? answers.filter((a) => a !== null).length : 0),
    [answers],
  );

  // Keyboard shortcuts: 1-6 answer, arrows move, F flags, Z undoes.
  const questionsRef = useRef<Doc<"questions">[]>([]);
  questionsRef.current = questions ?? [];
  const currentRef = useRef(0);
  currentRef.current = current;

  useEffect(() => {
    if (!attemptId || attempt?.status !== "in_progress") return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const qs = questionsRef.current;
      const i = currentRef.current;
      if (qs.length === 0) return;

      if (e.key >= "1" && e.key <= "9") {
        const oi = Number(e.key) - 1;
        const q = qs[i];
        if (!q) return;
        if (oi < q.options.length) {
          e.preventDefault();
          pushUndo(i);
          q.multi === true ? handleToggleMulti(i, oi) : handleSingle(i, oi);
        }
        return;
      }
      // In RTL languages the reading direction is mirrored, so arrows swap.
      const forwardKey = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
      const backKey = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
      if (e.key === forwardKey || e.key === "Enter") {
        e.preventDefault();
        if (i + 1 <= maxIndexRef.current) {
          const next = i + 1;
          setCurrent(next);
          if (attemptId) void saveCursor({ attemptId, index: next });
        }
        else setReviewOpen(true);
      } else if (e.key === backKey) {
        e.preventDefault();
        setCurrent(Math.max(0, i - 1));
      } else if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        toggleFlag(i);
      } else if (e.key.toLowerCase() === "z") {
        e.preventDefault();
        undoLast();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptId, attempt?.status, questions?.length, dir]);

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
        <h1 className="text-heading font-semibold">{t.couldntStart}</h1>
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

  const spinner = (
    <>
      {!questions && offlineCopy && (
        <div className="fixed left-4 right-4 top-4 z-50 rounded-xl border border-chart-3/40 bg-chart-3/10 px-4 py-2.5 text-sm font-medium text-chart-3">
          {t.offlineBanner}
        </div>
      )}
      <LoadingScreen label={`${t.preparingExam}. ${t.dontRefresh}`} />
    </>
  );

  if (mockAttemptId) {
    if (!mockPaper || !attempt || !questions) return spinner;
  } else {
    if (!examData || !attempt || !questions || !answers) return spinner;
  }

  // A paper that loads with zero questions used to crash on `q.options`
  // below — show an empty state instead.
  if (questions.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 py-16 text-center">
        <EmptyState
          art={<EmptyShelfArt className="w-full" />}
          title={t.examEmptyTitle}
          body={t.examEmptyBody}
          action={
            <Button asChild>
              <Link to="/dashboard">{t.backToDashboard}</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const timeLow = !stopwatch && remaining !== null && remaining < 60_000;
  const timeWarn = !stopwatch && remaining !== null && remaining < 5 * 60_000;
  const seed = attempt.startedAt;
  const q = questions[current];
  const order = optionOrder(q.options.length, shuffleOptions, seed + current * 7);
  const selected = selectionFor(current);

  const hasMulti = questions.some((qq) => qq.multi === true);
  // Only a finished run locks answers.
  const answersLocked = attempt.status !== "in_progress";
  // The key is revealed only after the student has answered a question and
  // pressed the confirm button — the server hands it over for exactly those
  // questions (see getPracticeKeys). Practice runs always reveal; an exam run
  // reveals when the student picked instant correction (snapshotted on the
  // attempt).
  const revealed =
    !answersLocked &&
    (runMode === "practice" ? instantFeedback : attempt.instantFeedback === true);
  const practiceKey = revealed ? practiceKeys?.[current] : undefined;
  // Plain computation (no hook — this file has early returns above).
  let instantResult:
    | { earned: number; status: "correct" | "partial" | "wrong"; explanation?: string }
    | undefined;
  if (practiceKey && selected.length > 0) {
    // Grade with the same code the server grades with (and the same correction
    // system), so the instant preview matches the mark saved on submit.
    const mode = practiceKey.gradingMode ?? settings.gradingMode ?? "partial";
    const graded = gradeQuestion(
      {
        options: q.options,
        multi: q.multi === true,
        correctIndex: practiceKey.key[0] ?? 0,
        correctIndexes: practiceKey.key,
      },
      selected,
      mode,
      settings.penalty ?? 1,
    );
    instantResult = {
      earned: graded.earned,
      status: graded.status === "unanswered" ? "wrong" : graded.status,
      explanation: practiceKey.explanation,
    };
  }

  const navigator = (
    <aside className="lg:sticky lg:top-24 lg:self-start">
      <div className="card-soft overflow-hidden p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-sm font-bold">
            <Grid3x3 className="size-4 text-primary" />
            {t.navigator}
          </p>
          <span className="rounded-full bg-primary/10 text-center px-2 py-0.5 text-[11px] font-semibold text-primary">
            {interpolate(t.answeredOfTotal, { answered: answeredCount, total: questions.length })}
          </span>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <motion.div
            className="h-full rounded-full bg-primary"
            initial={false}
            animate={{ width: `${questions.length ? (answeredCount / questions.length) * 100 : 0}%` }}
            transition={{ duration: reduceMotion ? 0 : 0.4, ease: "easeOut" }}
          />
        </div>

        {/* Palette filters */}
        <div className="no-scrollbar mt-3 flex gap-1 overflow-x-auto">
          {(["all", "unanswered", "flagged"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setPaletteFilter(f)}
              className={
                paletteFilter === f
                  ? "shrink-0 rounded-full bg-primary/12 px-2.5 py-1 text-[11px] font-semibold text-primary"
                  : "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent/60"
              }
            >
              {f === "all" ? t.filterAll : f === "unanswered" ? t.filterUnanswered : t.filterFlagged}
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1.5 sm:grid-cols-8 lg:grid-cols-5">
          {questions.map((_, i) => {
            const answered = selectionFor(i).length > 0;
            const isFlagged = flagged.has(i);
            const isCurrent = i === current;
            const hidden =
              (paletteFilter === "unanswered" && answered) ||
              (paletteFilter === "flagged" && !isFlagged);
            if (hidden) return <span key={i} className="size-10 sm:size-9" />;
            return (
              <button
                key={i}
                type="button"
                aria-label={`${interpolate(t.jumpToQuestion, { n: i + 1 })} — ${answered ? t.filterAnswered : t.filterUnanswered}${isFlagged ? `, ${t.filterFlagged}` : ""}`}
                onClick={() => goTo(i)}
                className={
                  isCurrent
                    ? "flex size-10 items-center justify-center rounded-lg text-xs font-extrabold text-primary-foreground bg-primary transition-transform hover:scale-105 sm:size-9"
                    : "flex size-10 items-center justify-center rounded-lg text-xs font-semibold transition-all duration-200 hover:scale-105 sm:size-9 " +
                      (answered
                        ? "bg-primary/12 text-primary"
                        : isFlagged
                          ? "bg-chart-3/20 text-chart-3"
                          : "bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground")
                }
              >
                {i + 1}
              </button>
            );
          })}
        </div>

        {/* Stacked, not side-by-side: the long French labels overflowed a
            2-col grid and drew on top of each other. */}
        <div className="mt-3 flex flex-col gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className={
              flagged.has(current)
                ? "gap-1.5 border-chart-3/40 bg-chart-3/10 px-2 text-xs text-chart-3 hover:bg-chart-3/15 hover:text-chart-3"
                : "gap-1.5 px-2 text-xs"
            }
            onClick={() => toggleFlag(current)}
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
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 px-2 text-xs"
            onClick={undoLast}
            disabled={undoStack.length === 0}
          >
            <Undo2 className="size-3.5" />
            {t.undoAnswer}
          </Button>
        </div>

        {/* Keyboard cheat sheet */}
        <div className="mt-3 rounded-xl border border-border/60 bg-muted/30 px-3 py-2">
          <button
            type="button"
            onClick={() => setKeysOpen((v) => !v)}
            aria-expanded={keysOpen}
            className="flex w-full cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-muted-foreground"
          >
            <Keyboard className="size-3.5" />
            {t.keyboardShortcuts}
          </button>
          <AnimatePresence initial={false}>
            {keysOpen && (
              <motion.dl
                key="keys"
                className="grid grid-cols-2 gap-x-2 gap-y-1 overflow-hidden text-[10px] text-muted-foreground"
                initial={{ height: 0, opacity: 0, marginTop: 0 }}
                animate={{ height: "auto", opacity: 1, marginTop: 8 }}
                exit={{ height: 0, opacity: 0, marginTop: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.25, ease: "easeOut" }}
              >
                {(
                  [
                    ["1–6", t.keyAnswer],
                    ["← →", t.keyNext],
                    ["F", t.keyFlag],
                    ["Z", t.keyUndo],
                  ] as const
                ).map(([k, label]) => (
                  <div key={k} className="flex items-center gap-1.5">
                    <kbd className="rounded border border-border bg-card px-1 py-0.5 font-mono text-[9px]">
                      {k}
                    </kbd>
                    <span className="truncate">{label}</span>
                  </div>
                ))}
              </motion.dl>
            )}
          </AnimatePresence>
        </div>
      </div>
      <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
        {t.autosaveHint}
      </p>
    </aside>
  );

  return (
    <div
      className={`relative min-h-screen bg-background text-foreground overflow-hidden${
        reading === "sepia" ? " exam-reading-sepia" : reading === "night" ? " exam-reading-night" : ""
      }`}
    >
      {/* Animated gradient orbs */}
      

      {/* Exam chrome */}
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        {tutorMode && (
          <div className="flex items-center justify-center gap-2 border-b border-chart-4/25 bg-chart-4/10 px-4 py-1.5 text-center text-xs font-semibold text-chart-4">
            <GraduationCap className="size-3.5" />
            {t.tutorMode} — {t.tutorModeBody}
          </div>
        )}
        <div className="flex h-12 w-full items-center justify-between gap-2 px-3 sm:h-14 sm:gap-3 sm:px-4">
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
              <p className="truncate text-sm font-bold">{paperTitle}</p>
              <p className="hidden text-xs text-muted-foreground min-[420px]:block">
                {interpolate(t.questionOf, { i: current + 1, n: questions.length })}
              </p>
            </div>
            {focusMode && (
              <div className="flex items-center gap-2">
                <span
                  title={t.focusTabSwitches}
                  className={
                    tabSwitches > 0
                      ? "bg-destructive/12 px-2.5 py-1 text-[11px] font-semibold text-destructive ring-1 ring-destructive/25"
                      : "bg-chart-2/12 px-2.5 py-1 text-[11px] font-semibold text-chart-2 ring-1 ring-chart-2/25"
                  }
                >
                  {interpolate(t.focusSwitches, { n: tabSwitches })}
                </span>
                <span className="bg-muted px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-muted-foreground">
                  {formatTime(questionMs)}
                </span>
                <Button variant="ghost" size="sm" onClick={exitFocus} className="h-7 px-2 text-xs">
                  {t.focusExit}
                </Button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            {remaining !== null && !hideClock && (
              <div
                className={
                  timeLow
                    ? "rounded-xl px-2 py-1.5 font-mono text-base font-bold tabular-nums sm:px-3.5 sm:text-lg text-destructive ring-1 ring-destructive/25"
                    : timeWarn
                      ? "rounded-xl bg-chart-3/12 px-2 py-1.5 font-mono text-base font-bold tabular-nums sm:px-3.5 sm:text-lg text-chart-3 ring-1 ring-chart-3/25"
                      : "rounded-xl bg-primary/10 px-2 py-1.5 font-mono text-base font-bold tabular-nums sm:px-3.5 sm:text-lg text-primary ring-1 ring-primary/20"
                }
                title={stopwatch ? t.elapsedLabel : t.timeLeftLabel}
              >
                {stopwatch && (
                  <span className="me-1 text-[10px] font-bold uppercase opacity-70">
                    {t.elapsedLabel}
                  </span>
                )}
                {formatTime(remaining)}
              </div>
            )}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 text-muted-foreground"
                  aria-label={t.examDisplay}
                >
                  <SlidersHorizontal className="size-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-60 p-1.5">
                <div className="flex flex-col items-start gap-1 rounded-md px-2 py-1.5">
                  <span className="text-xs font-medium text-muted-foreground">{t.examClock}</span>
                  <div className="flex flex-wrap gap-1">
                    <Button
                      size="sm"
                      variant={hideClock ? "outline" : "secondary"}
                      onClick={() => changeHideClock(false)}
                    >
                      {t.examShow}
                    </Button>
                    <Button
                      size="sm"
                      variant={hideClock ? "secondary" : "outline"}
                      onClick={() => changeHideClock(true)}
                    >
                      {t.examHide}
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col items-start gap-1 rounded-md px-2 py-1.5">
                  <span className="text-xs font-medium text-muted-foreground">{t.examConfirmSubmit}</span>
                  <div className="flex flex-wrap gap-1">
                    <Button
                      size="sm"
                      variant={confirmOnlyUnanswered ? "outline" : "secondary"}
                      onClick={() => changeConfirmUnanswered(false)}
                    >
                      {t.examConfirmAlways}
                    </Button>
                    <Button
                      size="sm"
                      variant={confirmOnlyUnanswered ? "secondary" : "outline"}
                      onClick={() => changeConfirmUnanswered(true)}
                    >
                      {t.examConfirmUnanswered}
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col items-start gap-1 rounded-md px-2 py-1.5">
                  <span className="text-xs font-medium text-muted-foreground">{t.examReading}</span>
                  <div className="flex flex-wrap gap-1">
                    {(["", "sepia", "night"] as const).map((m) => (
                      <Button
                        key={m || "default"}
                        size="sm"
                        variant={reading === m ? "secondary" : "outline"}
                        onClick={() => applyReading(m)}
                      >
                        {m === "" ? t.readingDefault : m === "sepia" ? t.readingSepia : t.readingNight}
                      </Button>
                    ))}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
            <span
              className="hidden items-center gap-1.5 text-xs font-medium text-muted-foreground sm:flex"
              title={t.autosaveHint}
            >
              {saving ? (
                <>
                  <Cloud className="size-3.5 animate-pulse" />
                  {t.savingNow}
                </>
              ) : savedAt ? (
                <>
                  <CloudCheck className="size-3.5 text-chart-2" />
                  {t.savedJustNow}
                </>
              ) : null}
            </span>
            <Button size="sm" onClick={() => setReviewOpen(true)} className="gap-1.5">
              <Send className="size-3.5" />
              {t.submit}
            </Button>
          </div>
        </div>
        <div className="h-1 w-full bg-muted">
          <motion.div
            className="h-full bg-primary"
            initial={false}
            animate={{
              width: `${questions.length ? ((current + 1) / questions.length) * 100 : 0}%`,
            }}
            transition={{ duration: reduceMotion ? 0 : 0.35, ease: "easeOut" }}
          />
        </div>
      </header>

      <main className="relative z-10 grid w-full gap-4 px-3 py-5 sm:gap-6 sm:px-4 sm:py-8 lg:grid-cols-[1fr_250px]">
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
            <Card className="card-lift overflow-hidden py-0 border border-border bg-card">
              <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
                <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
                  <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Gauge className="size-3.5" />
                    {interpolate(t.questionOf, { i: current + 1, n: questions.length })}
                  </span>
                  <div className="flex items-center gap-2">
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
                          ? "flex items-center gap-1.5 bg-chart-3/15 px-2.5 py-1 text-xs font-semibold text-chart-3 transition-colors"
                          : "flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/60"
                      }
                    >
                      {flagged.has(current) ? (
                        <FlagOff className="size-3.5" />
                      ) : (
                        <Flag className="size-3.5" />
                      )}
                      {flagged.has(current) ? t.flaggedForReview : t.flagForReview}
                    </button>
                    <BookmarkButton
                      questionId={q._id}
                      examId={mockAttemptId ? undefined : (examData?.exam?._id ?? (q.examId as Id<"exams"> | undefined))}
                    />
                  </div>
                </div>
              </div>
              <CardContent className="px-4 py-6 sm:px-6">
                <div className="flex flex-wrap items-start gap-3">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground text-sm font-extrabold">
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
                  {/* Confidence picker — right of the question heading, above the answers */}
                  {selected.length > 0 && (
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span className="text-xs font-medium text-muted-foreground">
                        {t.confidenceLabel}
                      </span>
                      {(["sure", "guess"] as const).map((c) => {
                        const active = attempt?.confidence?.[current] === c;
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setConfidence(current, c)}
                            className={
                              active
                                ? c === "sure"
                                  ? "bg-chart-2/15 px-2.5 py-1 text-xs font-semibold text-chart-2 ring-1 ring-chart-2/30"
                                  : "bg-chart-3/18 px-2.5 py-1 text-xs font-semibold text-chart-3 ring-1 ring-chart-3/30"
                                : "border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/60"
                            }
                          >
                            {c === "sure" ? t.confidenceSure : t.confidenceGuess}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="mt-6 space-y-2.5">
                  {order.map((oi, pos) => {
                    const isSel = selected.includes(oi);
                    const isKey = !!instantResult && practiceKey!.key.includes(oi);
                    const isWrongPick = !!instantResult && isSel && !isKey;
                    return (
                      <label
                        key={oi}
                        tabIndex={0}
                        role={q.multi === true ? "checkbox" : "radio"}
                        aria-checked={isSel}
                        onKeyDown={(e) => {
                          if (e.key !== "Enter" && e.key !== " ") return;
                          e.preventDefault();
                          if (answersLocked) return;
                          pushUndo(current);
                          q.multi === true ? handleToggleMulti(current, oi) : handleSingle(current, oi);
                        }}
                        className={
                          isKey
                            ? "flex w-full cursor-pointer items-center gap-3 rounded-xl border-2 border-chart-2 bg-chart-2/10 px-4 py-3 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                            : isWrongPick
                              ? "flex w-full cursor-pointer items-center gap-3 rounded-xl border-2 border-destructive bg-destructive/10 px-4 py-3 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                              : isSel
                                ? "flex w-full cursor-pointer items-center gap-3 rounded-xl is-selected px-4 py-3 shadow-[var(--shadow-lift)] ring-1 ring-primary/30 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                                : "flex w-full cursor-pointer items-center gap-3 rounded-[var(--radius)] border border-border bg-card px-4 py-3 transition-all hover:border-[rgba(255,255,255,0.15)] hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        }
                        onClick={(e) => {
                          e.preventDefault();
                          if (answersLocked) return;
                          pushUndo(current);
                          q.multi === true ? handleToggleMulti(current, oi) : handleSingle(current, oi);
                        }}
                      >
                        {(() => {
                          const badge = (
                            <span
                              className={
                                isSel
                                  ? "flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground text-xs font-bold"
                                  : "flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-card/80 text-xs font-semibold text-muted-foreground"
                              }
                            >
                              {LETTERS[pos]}
                            </span>
                          );
                          if (q.multi === true) {
                            return (
                              <span className="flex shrink-0 items-center gap-2">
                                {badge}
                                <Checkbox checked={isSel} tabIndex={-1} className="pointer-events-none" />
                              </span>
                            );
                          }
                          return badge;
                        })()}
                        <span className={isSel ? "font-medium break-words" : "break-words"}>{q.options[oi]}</span>
                        {isKey && <CheckCircle2 className="ms-auto size-4 shrink-0 text-chart-2" />}
                        {isWrongPick && <CircleX className="ms-auto size-4 shrink-0 text-destructive" />}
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
                      <motion.span
                        aria-hidden
                        className="mt-0.5 flex shrink-0"
                        initial={{ scale: reduceMotion ? 1 : 0.5 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 520, damping: 22 }}
                      >
                        <CheckCircle2 className="size-4 text-chart-2" />
                      </motion.span>
                    ) : instantResult.status === "partial" ? (
                      <Circle className="mt-0.5 size-4 shrink-0 text-chart-3" />
                    ) : (
                      <CircleX className="mt-0.5 size-4 shrink-0 text-destructive" />
                    )}
                    <div>
                      <p className="font-bold">
                        {instantResult.status === "correct"
                          ? t.instantCorrect
                          : instantResult.status === "partial"
                            ? t.instantPartial
                            : t.instantWrong}
                      </p>
                      {instantResult.explanation && (
                        <p className="mt-1 text-muted-foreground">
                          <span className="font-semibold text-foreground">{t.explanation} </span>
                          {instantResult.explanation}
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* Confirm button — below the answers and feedback panel */}
                {selected.length > 0 && (
                  <div className="mt-4 flex items-center justify-end gap-3 border-t border-border/60 pt-4">
                    {revealed && instantResult == null && attempt?.confirmed?.[current] !== true && (
                      <Button
                        size="sm"
                        className="gap-1.5"
                        onClick={() => confirmCurrent(current)}
                      >
                        <Check className="size-3.5" />
                        {t.confirmAnswer}
                      </Button>
                    )}
                  </div>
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
                const ord = optionOrder(qq.options.length, shuffleOptions, seed + i * 7);
                const locked = i > maxIndex;
                return (
                  <Card
                    key={qq._id}
                    className={`card-lift py-0 ${locked ? "opacity-45" : ""}`}
                    id={`q-${i}`}
                  >
                    <CardContent className="py-5">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground text-sm font-bold">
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
                        {ord.map((oi, pos) => {
                          const isSel = sel.includes(oi);
                          return (
                            <label
                              key={oi}
                              tabIndex={0}
                              role={qq.multi === true ? "checkbox" : "radio"}
                              aria-checked={isSel}
                              onKeyDown={(e) => {
                                if (e.key !== "Enter" && e.key !== " ") return;
                                e.preventDefault();
                                if (locked) return;
                                pushUndo(i);
                                qq.multi === true ? handleToggleMulti(i, oi) : handleSingle(i, oi);
                              }}
                              className={
                                isSel
                                  ? "flex w-full cursor-pointer items-center gap-3 rounded-xl is-selected px-4 py-3.5 shadow-[var(--shadow-lift)] ring-2 ring-primary/40 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                                  : "flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border/60 bg-card/80 -sm px-4 py-3.5 transition-all hover:border-primary/40 hover:bg-primary/5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                              }
                              onClick={(e) => {
                                e.preventDefault();
                                if (locked) return;
                                pushUndo(i);
                                qq.multi === true ? handleToggleMulti(i, oi) : handleSingle(i, oi);
                              }}
                            >
                              {(() => {
                                const badge = (
                                  <span
                                    className={
                                      isSel
                                        ? "flex size-7 shrink-0 items-center justify-center rounded-lg bg-[image:var(--gradient-primary)] text-xs font-bold text-white"
                                        : "flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-xs font-semibold text-muted-foreground"
                                    }
                                  >
                                    {LETTERS[pos]}
                                  </span>
                                );
                                if (qq.multi === true) {
                                  return (
                                    <span className="flex shrink-0 items-center gap-2">
                                      {badge}
                                      <Checkbox checked={isSel} tabIndex={-1} className="pointer-events-none" />
                                    </span>
                                  );
                                }
                                return badge;
                              })()}
                              <span className={isSel ? "font-medium break-words" : "break-words"}>{qq.options[oi]}</span>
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
                onClick={() => goTo(current - 1)}
                disabled={current === 0}
                className="gap-1.5"
              >
                <ChevronLeft className="size-4 rtl:-scale-x-100" />
                {t.previous}
              </Button>
              <div className="no-scrollbar flex max-w-[45%] items-center gap-1.5 overflow-x-auto px-1 py-1">
                {/* Dot navigation */}
                {questions.map((_, i) =>
                  i > maxIndex ? (
                    <span key={i} className="size-2.5 shrink-0 rounded-full bg-muted/40" />
                  ) : (
                    <button
                    key={i}
                    type="button"
                    aria-label={interpolate(t.jumpToQuestion, { n: i + 1 })}
                    onClick={() => goTo(i)}
                    className={
                      i === current
                        ? "h-2.5 w-6 rounded-full bg-primary transition-all"
                        : selectionFor(i).length > 0
                          ? "size-2.5 shrink-0 rounded-full bg-primary/45 transition-all hover:bg-primary/70"
                          : "size-2.5 shrink-0 rounded-full bg-muted-foreground/30 transition-all hover:bg-muted-foreground/60"
                      }
                    />
                  ),
                )}
              </div>
              {current < maxIndex ? (
                <Button
                  onClick={() => goTo(current + 1)}
                  className="gap-1.5"
                >
                  {t.next}
                  <ChevronRight className="size-4 rtl:-scale-x-100" />
                </Button>
              ) : (
                <Button onClick={requestSubmit} className="gap-1.5">
                  <Send className="size-4" />
                  {t.finishExam}
                </Button>
              )}
            </div>
          )}
          {viewMode === "list" && (
            <div className="mt-6 flex justify-center">
              <Button onClick={requestSubmit} size="lg" className="h-12 gap-2 px-8">
                <Send className="size-4" />
                {t.finishExam}
              </Button>
            </div>
          )}
        </div>

        {navigator}
      </main>

      {/* Review before submitting */}
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.reviewTitle}</DialogTitle>
            <DialogDescription>
              {interpolate(t.reviewSummary, {
                answered: answeredCount,
                flagged: flagged.size,
                unanswered: questions.length - answeredCount,
              })}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap gap-2">
            {(["all", "unanswered", "flagged"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setPaletteFilter(f)}
                className={
                  paletteFilter === f
                    ? "bg-primary/12 px-3 py-1.5 text-xs font-semibold text-primary"
                    : "border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/60"
                }
              >
                {f === "all" ? t.filterAll : f === "unanswered" ? t.filterUnanswered : t.filterFlagged}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
            {questions.map((_, i) => {
              const answered = selectionFor(i).length > 0;
              const isFlagged = flagged.has(i);
              const hidden =
                (paletteFilter === "unanswered" && answered) ||
                (paletteFilter === "flagged" && !isFlagged);
              if (hidden) return <span key={i} className="h-10 sm:h-9" />;
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`${interpolate(t.jumpToQuestion, { n: i + 1 })} — ${answered ? t.filterAnswered : t.filterUnanswered}${isFlagged ? `, ${t.filterFlagged}` : ""}`}
                  onClick={() => {
                    goTo(i);
                    setReviewOpen(false);
                  }}
                  className={
                    isFlagged
                      ? "relative flex h-10 items-center justify-center rounded-lg bg-chart-3/20 text-xs font-bold text-chart-3 transition-transform hover:scale-105 sm:h-9"
                      : answered
                        ? "flex h-10 items-center justify-center rounded-lg bg-chart-2/18 text-xs font-bold text-chart-2 transition-transform hover:scale-105 sm:h-9"
                        : "flex h-10 items-center justify-center rounded-lg bg-muted text-xs font-bold text-muted-foreground transition-transform hover:scale-105 sm:h-9"
                  }
                >
                  {i + 1}
                  {isFlagged && (
                    <Flag className="absolute -end-0.5 -top-0.5 size-2.5 fill-current" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded bg-chart-2/40" />
              {t.filterAnswered}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded bg-muted" />
              {t.filterUnanswered}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded bg-chart-3/40" />
              {t.filterFlagged}
            </span>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewOpen(false)}>
              {t.keepWorking}
            </Button>
            <Button onClick={() => doSubmit()} disabled={submitting} className="gap-2">
              <Send className="size-4" />
              {submitting ? t.submitting : t.submitExamBtn}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Submit confirmation (kept for the instant auto-submit path) */}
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
              onClick={() => examId ? navigate(`/exam/${examId}`, { replace: true }) : navigate("/dashboard", { replace: true })}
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
