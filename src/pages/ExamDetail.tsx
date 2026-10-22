import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAccess } from "@/hooks/use-access";
import { useI18n, interpolate } from "@/i18n/i18n";
import { AppShell } from "@/components/AppShell";
import { LockArt } from "@/components/Illustrations";
import {
  Clock3,
  Copy,
  EyeOff,
  FileText,
  Focus,
  Hourglass,
  List,
  Play,
  Presentation,
  Printer,
  RotateCcw,
  Shuffle,
  Sparkles,
  Target,
  Timer,
  Zap,
} from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Leaderboard } from "@/components/Leaderboard";
import { printPaper } from "@/lib/print-paper";

/** i18n key for each correction system's short label. */
const CORRECTION_LABEL_KEYS = {
  strict: "correctionStrictShort",
  partial: "correctionPartialShort",
  negative: "correctionNegativeShort",
  all_or_nothing: "correctionAllOrNothingShort",
  general: "correctionGeneralShort",
} as const;

export default function ExamDetail() {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const access = useAccess();
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const retryWrongParam = searchParams.get("retryWrong");
  const data = useQuery(
    api.quality.getStudentExam,
    examId ? { examId: examId as Id<"exams"> } : "skip",
  );
  const duplicateExam = useMutation(api.content.duplicateExam);

  // ------------------------------------------------------------ print / PDF
  // A student prints the stripped paper they already have. An admin can ask for
  // the keyed copy, which is fetched once on demand and printed automatically.
  const [printMode, setPrintMode] = useState<"none" | "plain" | "keyed">("none");
  const keyedDocs = useQuery(
    api.quality.getExam,
    access.isAdmin && printMode === "keyed" && examId ? { examId: examId as Id<"exams"> } : "skip",
  );
  useEffect(() => {
    if (printMode === "none") return;
    if (printMode === "keyed" && !keyedDocs) return;
    const live = data && !("locked" in data) ? data : null;
    if (!live) return;
    const rows =
      printMode === "keyed" && keyedDocs?.questions
        ? keyedDocs.questions.map((q) => ({
            prompt: q.prompt,
            options: q.options,
            key: q.multi && q.correctIndexes?.length ? q.correctIndexes : [q.correctIndex],
          }))
        : live.questions.map((q) => ({ prompt: q.prompt, options: q.options, key: [] as number[] }));
    printPaper({
      title: live.exam.title,
      subtitle: interpolate(t.questionsCount, { n: rows.length }),
      questions: rows,
      answerKey: rows.map((r) => r.key),
      withAnswers: printMode === "keyed",
    });
    setPrintMode("none");
  }, [printMode, keyedDocs, data, t]);

  // ------------------------------------------------------ start setup
  // The student picks the layout and sets the countdown right before
  // starting; both are snapshotted on the attempt so the run matches.
  const [viewChoice, setViewChoice] = useState<"slide" | "list">("slide");
  const [setupOpen, setSetupOpen] = useState(false);
  const [timeChoice, setTimeChoice] = useState<"countdown" | "stopwatch">("stopwatch");
  const [focusChoice, setFocusChoice] = useState(false);
  // Corrections during the run: instant (grade + justification per answer) or
  // end only (overall mark + every correction at the end).
  const [feedbackChoice, setFeedbackChoice] = useState<"instant" | "end">("end");
  const [minutes, setMinutes] = useState(30);
  // The student's own global start defaults (profile card) — seeds the dialog.
  const prefs = useQuery(api.study.getPrefs);

  // Seed the start screen from the admin's defaults, then let the student's own
  // last choice win (remembered per browser). Must live above the early returns
  // below — hooks can't be added conditionally once data has loaded. Guarded by
  // the exam id so a background refetch can't wipe a choice just made.
  const seededFor = useRef<string | null>(null);
  useEffect(() => {
    const exam = data && !("locked" in data) ? data.exam : null;
    if (!exam || seededFor.current === exam._id) return;
    seededFor.current = exam._id;
    const s = exam.settings ?? {};
    setViewChoice(s.viewMode === "list" ? "list" : "slide");
    // The admin's instant-feedback flag seeds the student's default choice.
    setFeedbackChoice(s.instantFeedback === true ? "instant" : "end");
    // The student's own global defaults (profile card) fill any gaps next,
    // before the per-exam memory gets the final say.
    if (prefs?.examView) setViewChoice(prefs.examView);
    if (prefs?.examClock) setTimeChoice(prefs.examClock);
    if (prefs?.examFeedback) setFeedbackChoice(prefs.examFeedback);
    if (typeof prefs?.examMinutes === "number" && prefs.examMinutes > 0) {
      setMinutes(Math.max(1, Math.min(600, Math.round(prefs.examMinutes))));
    }
    try {
      const saved = JSON.parse(
        window.localStorage.getItem(`qp:setup:${exam._id}`) ?? "null",
      ) as
        | {
            view?: "slide" | "list";
            clock?: "countdown" | "stopwatch";
            mins?: number;
            fb?: "instant" | "end";
          }
        | null;
      if (saved?.view) setViewChoice(saved.view);
      if (saved?.clock) setTimeChoice(saved.clock);
      if (typeof saved?.mins === "number" && saved.mins > 0) setMinutes(saved.mins);
      if (saved?.fb) setFeedbackChoice(saved.fb);
    } catch {
      // A corrupt entry just falls back to the defaults.
    }
  }, [data, prefs]);

  // Remember the setup so the dialog opens on the same choices next time.
  useEffect(() => {
    const exam = data && !("locked" in data) ? data.exam : null;
    if (!exam) return;
    window.localStorage.setItem(
      `qp:setup:${exam._id}`,
      JSON.stringify({ view: viewChoice, clock: timeChoice, mins: minutes, fb: feedbackChoice }),
    );
  }, [data, viewChoice, timeChoice, minutes, feedbackChoice]);

  /** Jump back into an unfinished run instead of dealing a new paper. */
  const continueRun = () => {
    if (!examId || !resume) return;
    navigate(`/take/${examId}?resume=${resume.attemptId}`);
  };

  const startExam = async (mode: "exam" | "practice" = "exam") => {
    if (!examId) return;
    const params = new URLSearchParams();
    if (retryWrongParam) params.set("retryWrong", retryWrongParam);
    if (mode === "practice") {
      params.set("mode", "practice");
    } else {
      params.set("view", viewChoice);
      params.set("clock", timeChoice);
      if (focusChoice) params.set("focus", "1");
      params.set("mins", String(Math.max(1, Math.min(600, minutes || 30))));
      params.set("fb", feedbackChoice === "instant" ? "instant" : "end");
    }
    const suffix = params.toString() ? `?${params.toString()}` : "";
    navigate(`/take/${examId}${suffix}`);
  };

  if (data === undefined || access.state === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">{t.loadingExam}</p>
      </div>
    );
  }

  if (!data || "locked" in data) {
    const locked = data ? "locked" in data : false;
    return (
      <AppShell width="w-full">
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <LockArt className="w-48" />
          <h1 className="mt-6 text-heading font-semibold">
            {locked ? t.lockedExamTitle : t.examNotFound}
          </h1>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            {locked ? t.lockedExamBody : t.lockedExamBodyShort}
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            {locked && (
              <Button asChild className="gap-2">
                <Link to="/pricing">{t.getThePass}</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link to="/dashboard">{t.backToDashboard}</Link>
            </Button>
          </div>
        </div>
      </AppShell>
    );
  }

  const { exam, questions, resume } = data;
  const isAdmin = access.isAdmin;
  const settings = exam.settings ?? {};
  const hasMulti = questions.some((q) => q.multi === true);
  const isRetryWrong = !!retryWrongParam;

  const gradingBadge =
    settings.gradingMode && settings.gradingMode !== "partial"
      ? { icon: Target, label: t[CORRECTION_LABEL_KEYS[settings.gradingMode]] }
      : null;
  const summaryItems: { icon: React.ComponentType<{ className?: string }>; label: string }[] = [
    {
      icon: Presentation,
      label: t.studentSetsView,
    },
    { icon: Clock3, label: t.studentSetsTime },
    ...(settings.shuffleQuestions || settings.shuffleOptions
      ? [{ icon: Shuffle, label: t.summaryShuffle }]
      : []),
    feedbackChoice === "instant"
      ? { icon: Sparkles, label: t.feedbackInstant }
      : { icon: EyeOff, label: t.feedbackEnd },
  ];
  if (gradingBadge) {
    summaryItems.push(gradingBadge);
  }

  return (
    <AppShell
      width="w-full"
      crumbs={[
        { label: t.dashboardShort, to: "/dashboard" },
        { label: exam.title },
      ]}
    >
      {/* Animated gradient orbs */}
      

      {/* ---------------------------------------------------------- exam brief */}
      <section className="surface-premium relative overflow-hidden rounded-3xl border border-border/60 p-6 sm:p-8">
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {isRetryWrong && (
                <Badge className="gap-1 bg-chart-3/15 text-chart-3 hover:bg-chart-3/15">
                  <Zap className="size-3" />
                  {t.retryWrong}
                </Badge>
              )}
              {exam.subject && <Badge variant="secondary">{exam.subject}</Badge>}
              {isAdmin && (
                <>
                  <Badge
                    variant="outline"
                    className="border-chart-2/30 bg-chart-2/10 text-chart-2"
                  >
                    {t.adminPreview}
                  </Badge>
                  <Badge
                    variant="outline"
                    className="cursor-pointer gap-1 hover:border-primary/40 hover:text-primary"
                    onClick={async () => {
                      try {
                        const id = await duplicateExam({ examId: exam._id });
                        toast.success(t.duplicated);
                        navigate(`/edit/${id}`);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : String(err));
                      }
                    }}
                  >
                    <Copy className="size-3" />
                    {t.duplicateExam}
                  </Badge>
                </>
              )}
            </div>
            <h1 className="mt-3 text-balance text-display font-semibold tracking-tight">
              {exam.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <FileText className="size-4" />
                {exam.questionCount} {t.mcQuestions}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock3 className="size-4" />
                {t.studentSetsTime}
              </span>
            </div>
          </div>
          <Button
            size="lg"
            onClick={() => setSetupOpen(true)}
            className="h-12 shrink-0 gap-2 px-7 text-[15px]"
          >
            <Play className="size-4 fill-current" />
            {t.startExam}
          </Button>
        </div>

        {/* Settings chips */}
        <div className="relative mt-6 flex flex-wrap gap-2">
          {summaryItems.map(({ icon: Icon, label }, i) => (
            <motion.span
              key={i}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25, delay: i * 0.05 }}
              className="flex items-center gap-1.5 border border-border/70 bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground "
            >
              <Icon className="size-3.5" />
              {label}
            </motion.span>
          ))}
          {hasMulti && (
            <span className="flex items-center gap-1.5 border border-chart-4/30 bg-chart-4/10 px-3 py-1.5 text-xs font-medium text-chart-4">
              {t.typeMultiple}
            </span>
          )}
        </div>

        {/* Print / PDF */}
        <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{t.printBody}</p>
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => setPrintMode(isAdmin ? "keyed" : "plain")}
          >
            <Printer className="size-4" />
            {isAdmin ? t.printWithAnswers : t.printButton}
          </Button>
        </div>

        {resume && (
          <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-chart-3/30 bg-chart-3/8 px-4 py-3">
            <p className="text-sm font-medium">
              {interpolate(t.continueRunBody, {
                m: Math.max(0, Math.round((Date.now() - resume.startedAt) / 60000)),
              })}
            </p>
            <Button onClick={continueRun} variant="outline" className="gap-2">
              <RotateCcw className="size-4" />
              {t.continueRun}
            </Button>
          </div>
        )}
      </section>

      {/* ----------------------------------------------------------- rules card */}
      <Card className="mt-5 border-primary/20 bg-primary/5 py-0">
        <CardContent className="flex items-start gap-3 py-4">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <FileText className="size-4" />
          </span>
          <p className="text-sm leading-relaxed text-muted-foreground">
            <span className="font-bold text-foreground">{t.examRules} </span>
            {t.examRulesBody}
          </p>
        </CardContent>
      </Card>

      {/* ----------------------------------------------------- mode chooser */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {(
          [
            {
              mode: "exam" as const,
              icon: Play,
              title: t.examMode,
              body: t.examRulesBody,
            },
            {
              mode: "practice" as const,
              icon: Zap,
              title: t.practiceMode,
              body: t.practiceModeBody,
            },
          ]
        ).map(({ mode, icon: Icon, title, body }) => (
          <button
            key={mode}
            type="button"
            onClick={() =>
              mode === "exam" ? setSetupOpen(true) : startExam("practice")
            }
            className="card-lift group flex items-start gap-3 p-4 text-start"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-foreground/10 bg-secondary text-primary">
              <Icon className="size-[18px]" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-2 text-sm font-bold">
                {title}
                {mode === "practice" && (
                  <Badge className="bg-chart-3/18 text-[10px] text-chart-3 hover:bg-chart-3/18">
                    {t.instantFeedbackLabel.split(" ")[0]}
                  </Badge>
                )}
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                {body}
              </span>
            </span>
          </button>
        ))}
      </div>

      {/* ---------------------------------------------------------- leaderboard */}
      {!isAdmin && <Leaderboard examId={exam._id} />}

      {/* ---------------------------------------------------------- question map */}

      {/* Start dialog — the student picks the layout and the timer. */}
      <Dialog open={setupOpen} onOpenChange={setSetupOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t.setupTitle}</DialogTitle>
            <DialogDescription>{t.setupBody}</DialogDescription>
          </DialogHeader>

          {/* On wide screens the pickers share one row so the dialog reads as
              a compact horizontal rectangle instead of a tall column. */}
          <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {t.setupView}
            </p>
            <div className="grid gap-2">
              {(
                [
                  ["slide", Presentation, t.setupViewSlide],
                  ["list", List, t.setupViewList],
                ] as const
              ).map(([value, Icon, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setViewChoice(value)}
                  className={
                    viewChoice === value
                      ? "flex items-center gap-2 rounded-xl is-selected px-3 py-3 text-sm font-bold text-primary"
                      : "flex items-center gap-2 rounded-xl border border-border px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50"
                  }
                >
                  <Icon className="size-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {t.setupTime}
            </p>
            <div className="grid gap-2">
              {(
                [
                  ["stopwatch", Hourglass, t.setupClockStopwatch],
                  ["countdown", Timer, t.setupClockCountdown],
                ] as const
              ).map(([value, Icon, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTimeChoice(value)}
                  className={
                    timeChoice === value
                      ? "flex items-center gap-2 rounded-xl is-selected px-3 py-3 text-sm font-bold text-primary"
                      : "flex items-center gap-2 rounded-xl border border-border px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50"
                  }
                >
                  <Icon className="size-4" />
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-2 rounded-xl bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
              {timeChoice === "countdown"
                ? t.setupClockCountdownHint
                : t.setupClockStopwatchHint}
            </p>
            {timeChoice === "countdown" && (
              <>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {[15, 30, 45, 60, 90, 120].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMinutes(m)}
                      className={
                        minutes === m
                          ? "rounded-xl is-selected px-3.5 py-2.5 text-sm font-bold text-primary"
                          : "rounded-xl border border-border px-3.5 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50"
                      }
                    >
                      {m} {t.min}
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <label htmlFor="setup-minutes" className="text-sm text-muted-foreground">
                    {t.setupMinutes}
                  </label>
                  <input
                    id="setup-minutes"
                    type="number"
                    min={1}
                    max={600}
                    value={minutes}
                    onChange={(e) =>
                      setMinutes(Math.max(1, Math.min(600, Number(e.target.value) || 1)))
                    }
                    className="h-10 w-24 rounded-xl border border-border bg-background px-3 text-sm font-bold tabular-nums outline-none focus:border-primary"
                  />
                  <span className="text-sm text-muted-foreground">{t.min}</span>
                </div>
              </>
            )}
          </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {t.setupFeedback}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  ["instant", Sparkles, t.setupFeedbackInstant, t.setupFeedbackInstantHint],
                  ["end", EyeOff, t.setupFeedbackEnd, t.setupFeedbackEndHint],
                ] as const
              ).map(([value, Icon, label, hint]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFeedbackChoice(value)}
                  className={
                    feedbackChoice === value
                      ? "flex items-start gap-2 rounded-xl is-selected px-3 py-3 text-sm font-bold text-primary"
                      : "flex items-start gap-2 rounded-xl border border-border px-3 py-3 text-start text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50"
                  }
                >
                  <Icon className="mt-0.5 size-4 shrink-0" />
                  <span className="min-w-0">
                    {label}
                    <span className="mt-0.5 block text-xs font-normal leading-relaxed">
                      {hint}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Focus mode sits in the body, not the footer: as a footer row the
              label wrapped into a column and spilled over the buttons. */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-3 py-2.5">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-bold">
                <Focus className="size-4" />
                {t.focusMode}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">{t.focusHint}</p>
            </div>
            <Switch
              checked={focusChoice}
              onCheckedChange={(v) => setFocusChoice(v)}
              aria-label={t.focusMode}
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSetupOpen(false)}>
              {t.cancel}
            </Button>
            <Button
              onClick={() => {
                setSetupOpen(false);
                void startExam("exam");
              }}
              className="gap-2"
            >
              <Play className="size-4 fill-current" />
              {t.startExam}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
