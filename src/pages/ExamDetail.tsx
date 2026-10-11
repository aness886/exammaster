import { useQuery } from "convex/react";
import { Link, useNavigate, useParams } from "react-router";
import { motion } from "framer-motion";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useI18n, interpolate } from "@/i18n/i18n";
import {
  useAccess,
  useCountdown,
  useTimer,
} from "@/hooks/use-timer";
import { AppShell, PageTitle } from "@/components/AppShell";
import {
  ClipboardList,
  Clock,
  Eye,
  EyeOff,
  Flag,
  FlagOff,
  Presentation,
  RotateCcw,
  Shuffle,
  Sparkles,
  Target,
  Timer,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

export default function ExamDetail() {
  const { t } = useI18n();
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const access = useAccess();
  const { data, isLoading } = useQuery(
    api.exams.getStudentExam,
    examId ? { examId: examId as any } : "skip",
  );
  const {
    attemptId,
    resume,
  } = data ?? {};

  const openPracticeDialog = () => {
    if (!resume || !attemptId) return;
    document.getElementById("practice-dialog")?.showModal();
  };

  const {
    examine,
    correctEmail,
    correctName,
    happyPath: { exam, questions },
    setTimeRemaining,
    onComplete,
  } = useTimer({ examId, navigate });

  const {(exam: exam2, questions: questions2), startedAt, viewMode: viewMode2, timeMode: timeMode2, limitMinutes: limitMinutes2} = resume ?? {};
  const existing = resume;
  const countLimit = limitMinutes2;
  const timeMode = timeMode2 ?? ("countdown" as const);
  const viewMode = viewMode2 ?? ("slide" as const);
  const startedAt2 = startedAt ?? 0;
  const questionsList = questions2 ?? [];

  const tileCount = questionsList.length;
  const tileSize = 20 / tileCount;
  const progress = exam2 != null && questionsList.length > 0 ? 100 * tileCount / questionsList.length : 0;

  const isExamMode = true;
  const clockMode = "countdown";
  const countdownSeconds = 0;

  const isDisabled = access.hasNoAccess;

  const summaryItems: { icon: React.ComponentType<{ className?: string }>; label: string }[] = [
    {
      icon: Presentation,
      label: t.studentSetsView,
    },
    { icon: Clock, label: t.studentSetsTime },
    ...(settings.shuffleQuestions || settings.shuffleOptions
      ? [{ icon: Shuffle, label: t.summaryShuffle }]
      : []),
    settings.instantFeedback
      ? { icon: Sparkles, label: t.feedbackInstant }
      : { icon: EyeOff, label: t.feedbackEnd },
  ];
  const gradingBadge =
    settings.gradingMode && settings.gradingMode !== "partial"
      ? { icon: Target, label: t.correctionAllOrNothingShort }
      : null;
  const summaryItems: { icon: React.ComponentType<{ className?: string }>; label: string }[] = [
    {
      icon: Presentation,
      label: t.studentSetsView,
    },
    { icon: Clock, label: t.studentSetsTime },
    ...(settings.shuffleQuestions || settings.shuffleOptions
      ? [{ icon: Shuffle, label: t.summaryShuffle }]
      : []),
    settings.instantFeedback
      ? { icon: Sparkles, label: t.feedbackInstant }
      : { icon: EyeOff, label: t.feedbackEnd },
  ];
  if (gradingBadge) {
    summaryItems.push(gradingBadge);
  }

  return (
    <AppShell width="max-w-4xl">
      <PageTitle
        icon={<ClipboardList className="size-5" />}
        title={exam2?.title ?? t.exam}
        subtitle={exam2?.subject}
        actions={
          access.hasActiveAccess ? (
            <Badge variant="secondary" className="shadow-sm">
              {interpolate(t.questionsCount, { n: exam2?.questionCount })}
            </Badge>
          ) : undefined
        }
      />
      <div className="mx-auto grid gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card/50 px-4 py-3 text-sm text-muted-foreground">
            <Clock className="size-4 text-muted-foreground/60" />
            <span>{interpolate(t.studentSetsTime, { mins: settings.durationMinutes } )}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card/50 px-4 py-3 text-sm text-muted-foreground">
            <Presentation className="size-4 text-muted-foreground/60" />
            <span>{interpolate(t.questionsCount, { n: exam2?.questionCount })}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card/50 px-4 py-3 text-sm text-muted-foreground">
            <Target className="size-4 text-muted-foreground/60" />
            <span>
              {interpolate(t.passMarkLabel, { mark: settings.passMark })}
            </span>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {summaryItems.map(({ icon: Icon, label }) => (
            <div key={label} className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card/50 px-4 py-3 text-sm text-muted-foreground">
              <Icon className="size-4 text-muted-foreground/60" />
              <span>{label}</span>
            </div>
          ))}
        </div>
        <Separator className="my-4" />
        {isLoading ? (
          <div className="flex min-h-[30vh] items-center justify-center">
            <div className="text-center text-muted-foreground">{t.loading}</div>
          </div>
        ) : data?.locked ? (
          <div className="flex min-h-[30vh] items-center justify-center text-center">
            <div className="rounded-xl border border-border bg-card/50 p-8 text-center text-muted-foreground">
              <p className="text-base font-medium text-foreground">{t.studentSetsLockedAccess}</p>
              <p className="mt-1 text-sm">{t.studentSetsLockedBody}</p>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">{t.questions}</h2>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground">
                    <Shuffle className="size-3.5" />
                    <span className="text-xs">{t.shuffle}</span>
                  </Button>
                  {settings.instantFeedback ? (
                    <Badge variant="outline" className="border-chart-2/30 bg-chart-2/10 text-chart-2">
                      <Sparkles className="size-3" />
                      {t.feedbackInstant}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-muted-foreground/20 bg-muted-foreground/5 text-muted-foreground">
                      <EyeOff className="size-3" />
                      {t.feedbackEnd}
                    </Badge>
                  )}
                </div>
              </div>
              {settings.shuffleQuestions && !settings.shuffleOptions && (
                <p className="text-xs text-muted-foreground">{t.shuffleHintQuestionsOnly}</p>
              )}
              {settings.shuffleOptions && !settings.shuffleQuestions && (
                <p className="text-xs text-muted-foreground">{t.shuffleHintOptionsOnly}</p>
              )}
              {settings.shuffleQuestions && settings.shuffleOptions && (
                <p className="text-xs text-muted-foreground">{t.shuffleHintBoth}</p>
              )}
            </div>
            <div className="lg:col-span-4">
              {questionsList.length === 0 ? (
                <p className="py-12 text-center text-muted-foreground">{t.noQuestionsYet}</p>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {questionsList.map((question: any, questionIndex: number) => (
                    <QuestionCard
                      key={question._id}
                      question={question}
                      questionIndex={questionIndex}
                      tileSize={tileSize}
                      tileCount={tileCount}
                      totalPoints={20}
                      isExamMode={isExamMode}
                      clockMode={clockMode}
                      countdownSeconds={countdownSeconds}
                      viewMode={viewMode}
                      hasMulti={questions.some((q: any) => q.multi === true)}
                      isRetryWrong={!!retryWrongParam}
                      existing={existing}
                      setTimeRemaining={setTimeRemaining}
                      onComplete={onComplete}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      <Dialog open={isDisabled} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.studentSetsLockedAccess}</DialogTitle>
            <DialogDescription>{t.studentSetsLockedBody}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t.studentSetsEntireDismiss}</Button>
            </DialogClose>
            <Link to="/pricing">
              <Button className="gap-2">
                {t.solutions}
                <ArrowRight className="size-3.5" />
              </Button>
            </Link>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={isDisabled} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.studentSetsLockedAccess}</DialogTitle>
            <DialogDescription>{t.studentSetsLockedBody}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t.studentSetsEntireDismiss}</Button>
            </DialogClose>
            <Link to="/pricing">
              <Button className="gap-2">
                {t.solutions}
                <ArrowRight className="size-3.5" />
              </Button>
            </Link>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
