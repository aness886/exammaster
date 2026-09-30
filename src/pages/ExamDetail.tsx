import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useAccess } from "@/hooks/use-access";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n, interpolate } from "@/i18n/i18n";
import logo from "@/assets/logo.svg";
import {
  ArrowLeft,
  Clock,
  Eye,
  EyeOff,
  FileText,
  List,
  Lock,
  Play,
  Shuffle,
  Sparkles,
  Target,
} from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";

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

  const startExam = async () => {
    if (!examId) return;
    const suffix = retryWrongParam ? `?retryWrong=${retryWrongParam}` : "";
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
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Lock className="size-6" />
        </div>
        <h1 className="text-2xl font-bold">
          {locked ? t.lockedExamTitle : t.examNotFound}
        </h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          {locked ? t.lockedExamBody : t.lockedExamBodyShort}
        </p>
        <div className="flex gap-2">
          {locked && (
            <Button asChild>
              <Link to="/pricing">{t.getThePass}</Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/dashboard">{t.backToDashboard}</Link>
          </Button>
        </div>
      </div>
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
    settings.timerEnabled === false
      ? { icon: Clock, label: t.noTimer }
      : { icon: Clock, label: `${exam.durationMinutes} ${t.min}` },
    ...(settings.shuffleQuestions || settings.shuffleOptions
      ? [{ icon: Shuffle, label: t.summaryShuffle }]
      : []),
    settings.instantFeedback
      ? { icon: Sparkles, label: t.feedbackInstant }
      : { icon: EyeOff, label: t.feedbackEnd },
    {
      icon: Target,
      label:
        settings.gradingMode === "strict"
          ? t.gradingStrictShort
          : settings.gradingMode === "negative"
            ? t.gradingNegativeShort
            : t.gradingPartialShort,
    },
  ];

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
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-bold tracking-tight">{exam.title}</h1>
              {exam.subject && <Badge variant="secondary">{exam.subject}</Badge>}
              {isAdmin && (
                <Badge variant="outline" className="border-chart-2/30 bg-chart-2/10 text-chart-2">
                  {t.adminPreview}
                </Badge>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <FileText className="size-4" />
                {exam.questionCount} {t.mcQuestions}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="size-4" />
                {settings.timerEnabled === false ? t.noTimer : `${exam.durationMinutes} ${t.minuteLimit}`}
              </span>
            </div>
            {isRetryWrong && (
              <Badge className="mt-2 bg-chart-3/15 text-chart-3 hover:bg-chart-3/15">{t.retryWrong}</Badge>
            )}
          </div>
          <Button size="lg" onClick={startExam} className="h-12 shrink-0 gap-2 px-7 text-[15px]">
            <Play className="size-4 fill-current" />
            {t.startExam}
          </Button>
        </div>

        {/* Settings summary chips */}
        <div className="mt-6 flex flex-wrap gap-2">
          {summaryItems.map(({ icon: Icon, label }, i) => (
            <span
              key={i}
              className="flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground"
            >
              <Icon className="size-3.5" />
              {label}
            </span>
          ))}
          {hasMulti && (
            <span className="flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground">
              {t.typeMultiple}
            </span>
          )}
        </div>

        <Card className="mt-6 border-primary/20 bg-primary/5 py-0">
          <CardContent className="py-4 text-sm leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground">{t.examRules} </span>
            {t.examRulesBody}
          </CardContent>
        </Card>

        <div className="mt-8 space-y-3">
          {questions.map((q, i) => (
            <Card key={q._id} className="border-border/70 py-0">
              <CardContent className="py-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-bold text-primary">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-relaxed">{q.prompt}</p>
                    <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                      {q.options.map((opt, oi) => (
                        <div key={oi} className="flex items-center gap-2 text-sm text-muted-foreground">
                          <span className="flex size-5 shrink-0 items-center justify-center rounded bg-muted text-[10px] font-semibold">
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
          ))}
        </div>

        <Separator className="my-8" />
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{t.readyHint}</p>
          <Button size="lg" onClick={startExam} className="gap-2">
            <Play className="size-4 fill-current" />
            {interpolate(t.startNMinuteExam, { n: exam.durationMinutes })}
          </Button>
        </div>
      </main>
    </div>
  );
}
