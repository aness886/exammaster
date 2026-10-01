import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useAccess } from "@/hooks/use-access";
import { useI18n, interpolate } from "@/i18n/i18n";
import { AppShell, PageTitle } from "@/components/AppShell";
import { LockArt } from "@/components/Illustrations";
import {
  ArrowLeft,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Hourglass,
  List,
  Pause,
  Play,
  Presentation,
  Shuffle,
  Sparkles,
  Target,
  Timer,
  Zap,
} from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Leaderboard } from "@/components/Leaderboard";

const LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

export default function ExamDetail() {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const access = useAccess();
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const retryWrongParam = searchParams.get("retryWrong");
  const data = useQuery(
    api.exams.getExam,
    examId ? { examId: examId as Id<"exams"> } : "skip",
  );
  const duplicateExam = useMutation(api.content.duplicateExam);

  // ------------------------------------------------------ start setup
  // The student picks the layout and sets the countdown right before
  // starting; both are snapshotted on the attempt so the run matches.
  const [viewChoice, setViewChoice] = useState<"slide" | "list">("slide");
  const [timeChoice, setTimeChoice] = useState<"countdown" | "stopwatch">("countdown");
  const [minutes, setMinutes] = useState(30);

  // Seed the start screen from the admin's defaults. Must live above the early
  // returns below — hooks can't be added conditionally once data has loaded.
  // Guarded by the exam id so a background refetch can't wipe a choice the
  // student just made.
  const seededFor = useRef<string | null>(null);
  useEffect(() => {
    const exam = data && !("locked" in data) ? data.exam : null;
    if (!exam || seededFor.current === exam._id) return;
    seededFor.current = exam._id;
    const s = exam.settings ?? {};
    setViewChoice(s.viewMode === "list" ? "list" : "slide");
    setMinutes(45);
  }, [data]);

  const startExam = async (mode: "exam" | "practice" = "exam") => {
    if (!examId) return;
    const params = new URLSearchParams();
    if (retryWrongParam) params.set("retryWrong", retryWrongParam);
    if (mode === "practice") {
      params.set("mode", "practice");
    } else {
      params.set("view", viewChoice);
      params.set("clock", timeChoice);
      params.set("mins", String(Math.max(1, Math.min(600, minutes || 30))));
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
      <AppShell width="max-w-4xl">
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <LockArt className="w-48" />
          <h1 className="mt-6 text-2xl font-extrabold">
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

  const { exam, questions, isAdmin } = data;
  const settings = exam.settings ?? {};
  const hasMulti = questions.some((q) => q.multi === true);
  const isRetryWrong = !!retryWrongParam;

  const summaryItems: { icon: React.ComponentType<{ className?: string }>; label: string }[] = [
    {
      icon: settings.viewMode === "list" ? List : Eye,
      label: settings.viewMode === "list" ? t.summaryList : t.summarySlide,
    },
    { icon: Clock, label: t.studentSetsTime },
    ...(settings.shuffleQuestions || settings.shuffleOptions
      ? [{ icon: Shuffle, label: t.summaryShuffle }]
      : []),
    settings.instantFeedback
      ? { icon: Sparkles, label: t.feedbackInstant }
      : { icon: EyeOff, label: t.feedbackEnd },
    {
      icon: Target,
      label: t.gradingAutoShort,
    },
  ];

  return (
    <AppShell
      width="max-w-4xl"
      crumbs={[
        { label: t.dashboardShort, to: "/dashboard" },
        { label: exam.title },
      ]}
    >
      {/* ---------------------------------------------------------- exam brief */}
      <section className="card-lift relative overflow-hidden p-6 sm:p-8">
        <div aria-hidden className="grad-bg-soft absolute inset-0" />
        <div
          aria-hidden
          className="absolute -end-16 -top-20 size-64 rounded-full bg-chart-3/15 blur-3xl"
        />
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
            <h1 className="mt-3 text-balance text-2xl font-extrabold tracking-tight sm:text-4xl">
              {exam.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <FileText className="size-4" />
                {exam.questionCount} {t.mcQuestions}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="size-4" />
                {t.studentSetsTime}
              </span>
            </div>
          </div>            <Button
              size="lg"
              onClick={() => startExam("exam")}
              className="h-12 shrink-0 gap-2 px-7 text-[15px] glow-primary"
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
              className="flex items-center gap-1.5 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur"
            >
              <Icon className="size-3.5" />
              {label}
            </motion.span>
          ))}
          {hasMulti && (
            <span className="flex items-center gap-1.5 rounded-full border border-chart-4/30 bg-chart-4/10 px-3 py-1.5 text-xs font-medium text-chart-4">
              {t.typeMultiple}
            </span>
          )}
        </div>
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
      </Card>        {/* ----------------------------------------------------- mode chooser */}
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
              onClick={() => startExam(mode)}
              className="card-lift group flex items-start gap-3 p-4 text-start"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/18 to-chart-4/10 text-primary ring-1 ring-inset ring-foreground/10">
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
      <section className="mt-9">
        <PageTitle
          icon={<FileText className="size-5" />}
          title={t.previewQuestions}
          subtitle={interpolate(t.questionsCount, { n: questions.length })}
        />
        <div className="mt-5 space-y-3">
          {questions.map((q, i) => (
            <motion.div
              key={q._id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: Math.min(i, 10) * 0.035 }}
            >
              <Card className="card-lift py-0">
                <CardContent className="py-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-chart-4 text-xs font-bold text-white">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium leading-relaxed">{q.prompt}</p>
                      <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                        {q.options.map((opt, oi) => (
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
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------- start setup (tab) */}
      <Card className="card-soft mt-9 py-0">
        <CardContent className="py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-base font-bold">
                <Presentation className="size-5 text-primary" />
                {t.setupTitle}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{t.setupBody}</p>
            </div>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {/* View */}
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {t.setupView}
              </p>
              <div className="grid grid-cols-2 gap-2">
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
                        ? "flex items-center gap-2 rounded-xl border-2 border-primary bg-primary/5 px-3 py-3 text-sm font-bold text-primary"
                        : "flex items-center gap-2 rounded-xl border border-border px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50"
                    }
                  >
                    <Icon className="size-4" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Clock — the student picks countdown or a count-up stopwatch */}
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {t.setupTime}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["countdown", Timer, t.setupClockCountdown],
                    ["stopwatch", Hourglass, t.setupClockStopwatch],
                  ] as const
                ).map(([value, Icon, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTimeChoice(value)}
                    className={
                      timeChoice === value
                        ? "flex items-center gap-2 rounded-xl border-2 border-primary bg-primary/5 px-3 py-3 text-sm font-bold text-primary"
                        : "flex items-center gap-2 rounded-xl border border-border px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50"
                    }
                  >
                    <Icon className="size-4" />
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-2 rounded-xl bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
                {timeChoice === "countdown" ? t.setupClockCountdownHint : t.setupClockStopwatchHint}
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
                            ? "rounded-xl border-2 border-primary bg-primary/5 px-3.5 py-2.5 text-sm font-bold text-primary"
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

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
            <p className="text-sm text-muted-foreground">{t.readyHint}</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="ghost" className="gap-2">
                <Link to="/dashboard">
                  <ArrowLeft className="size-4 rtl:-scale-x-100" />
                  {t.dashboardShort}
                </Link>
              </Button>
              {settings.instantFeedback && (
                <Button onClick={() => startExam("practice")} variant="outline" className="gap-2">
                  <Sparkles className="size-4" />
                  {t.practiceMode}
                </Button>
              )}
              <Button onClick={() => startExam("exam")} size="lg" className="gap-2">
                <Play className="size-4 fill-current" />
                {timeChoice === "stopwatch"
                  ? t.startStopwatchExam
                  : interpolate(t.startNMinuteExam, { n: Math.max(1, minutes || 30) })}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
