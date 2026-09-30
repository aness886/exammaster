import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n, interpolate } from "@/i18n/i18n";
import { useAccess } from "@/hooks/use-access";
import logo from "@/assets/logo.svg";
import {
  BookOpen,
  ChevronRight,
  ClipboardList,
  FileText,
  Plus,
  Pencil,
  Settings2,
  Sparkles,
  Timer,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

type Exam = Doc<"exams">;

const DEFAULT_SETTINGS: {
  viewMode: "slide" | "list";
  timerEnabled: boolean;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  randomCount: number;
  instantFeedback: boolean;
  gradingMode: "strict" | "partial" | "negative";
  penalty: number;
  passMark: number;
} = {
  viewMode: "slide",
  timerEnabled: true,
  shuffleQuestions: false,
  shuffleOptions: false,
  randomCount: 0,
  instantFeedback: false,
  gradingMode: "partial",
  penalty: 0.5,
  passMark: 10,
};

export default function ModulePage() {
  const { moduleId } = useParams<{ moduleId: string }>();
  const navigate = useNavigate();
  const { t, locale } = useI18n();
  const { isAdmin } = useAccess();
  const data = useQuery(
    api.exams.getModule,
    moduleId ? { moduleId: moduleId as Id<"modules"> } : "skip",
  );
  const createExam = useMutation(api.exams.createExam);
  const updateSettings = useMutation(api.exams.updateExamSettings);
  const createFromLectures = useMutation(api.exams.createExamFromLectures);
  const removeExam = useMutation(api.exams.removeExam);

  const [createOpen, setCreateOpen] = useState<null | "lecture" | "exam">(null);
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState(30);
  const [settingsFor, setSettingsFor] = useState<Exam | null>(null);
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS });
  const [pullFor, setPullFor] = useState<Exam | null>(null);
  const [pullMode, setPullMode] = useState<"manual" | "random">("random");
  const [perLecture, setPerLecture] = useState(2);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  if (data === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">{t.loading}</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <h1 className="text-2xl font-bold">{t.examNotFound}</h1>
        <Button asChild variant="outline">
          <Link to="/dashboard">{t.backToDashboard}</Link>
        </Button>
      </div>
    );
  }

  const openCreate = (kind: "lecture" | "exam") => {
    setTitle("");
    setDuration(kind === "lecture" ? 20 : 60);
    setCreateOpen(kind);
  };

  const submitCreate = async () => {
    if (!title.trim() || !moduleId || !createOpen) return;
    try {
      const examId = await createExam({
        title: title.trim(),
        durationMinutes: duration,
        questions: [
          {
            prompt: "Placeholder — replace me in the question editor",
            options: ["Option A", "Option B"],
            correctIndex: 0,
          },
        ],
        moduleId: moduleId as Id<"modules">,
        kind: createOpen,
        settings: { ...DEFAULT_SETTINGS },
      });
      setCreateOpen(null);
      navigate(`/edit/${examId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const openSettings = (exam: Exam) => {
    const merged = { ...DEFAULT_SETTINGS };
    if (exam.settings) {
      for (const [k, v] of Object.entries(exam.settings)) {
        if (v !== undefined) (merged as Record<string, unknown>)[k] = v;
      }
    }
    setSettings(merged);
    setSettingsFor(exam);
  };

  const submitSettings = async () => {
    if (!settingsFor) return;
    try {
      await updateSettings({ examId: settingsFor._id, settings });
      toast.success(t.settingsSaved);
      setSettingsFor(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const submitPull = async () => {
    if (!pullFor || !moduleId) return;
    try {
      const examId = await createFromLectures({
        moduleId: moduleId as Id<"modules">,
        title: pullFor.title || t.newExam,
        durationMinutes: pullFor.durationMinutes || 60,
        kind: "exam",
        perLecture: pullMode === "random" ? perLecture : undefined,
      });
      setPullFor(null);
      navigate(`/edit/${examId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const examList = data.exams;
  const lectureList = data.lectures;

  const ExamRow = ({ exam, kind }: { exam: Exam; kind: "lecture" | "exam" }) => (
    <Card className="group border-border/70 py-0 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_-12px_rgba(16,24,40,0.15)]">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
        <Link to={isAdmin ? `/edit/${exam._id}` : `/exam/${exam._id}`} className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {kind === "lecture" ? (
              <BookOpen className="size-4 text-muted-foreground" />
            ) : (
              <ClipboardList className="size-4 text-muted-foreground" />
            )}
            <h3 className="truncate font-semibold group-hover:text-primary">{exam.title}</h3>
            <Badge variant="secondary" className="shrink-0">
              {exam.questionCount} {t.questions}
            </Badge>
            {exam.published === false && <Badge variant="outline">{t.admin}</Badge>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Timer className="size-3.5" />
              {exam.settings?.timerEnabled === false ? t.noTimer : `${exam.durationMinutes} ${t.min}`}
            </span>
            {exam.settings?.instantFeedback && (
              <span className="flex items-center gap-1.5">
                <Sparkles className="size-3.5" />
                {t.feedbackInstant}
              </span>
            )}
          </div>
        </Link>
        {isAdmin && (
          <div className="flex shrink-0 gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground"
              onClick={() => openSettings(exam)}
              aria-label={t.examSettingsLabel}
            >
              <Settings2 className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-destructive"
              onClick={() => setDeleteId(exam._id)}
              aria-label={t.delete}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <img src={logo} alt="QuizHall" className="size-8 rounded-lg" />
            <span className="text-[17px] font-bold tracking-tight">QuizHall</span>
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <nav className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <Link to="/dashboard" className="hover:text-foreground">
            {t.dashboardShort}
          </Link>
          <ChevronRight className="size-3.5 rtl:-scale-x-100" />
          {data.year && (
            <>
              <Link to={`/year/${data.module.yearId}`} className="hover:text-foreground">
                {data.year.title}
              </Link>
              <ChevronRight className="size-3.5 rtl:-scale-x-100" />
            </>
          )}
          <span className="font-medium text-foreground">{data.module.title}</span>
        </nav>

        <h1 className="mt-4 text-3xl font-bold tracking-tight">{data.module.title}</h1>

        {/* Lectures section */}
        <section className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">{t.lectures}</h2>
            {isAdmin && (
              <Button variant="outline" size="sm" className="gap-2" onClick={() => openCreate("lecture")}>
                <Plus className="size-4" />
                {t.newLecture}
              </Button>
            )}
          </div>
          <div className="mt-4 space-y-3">
            {lectureList.length === 0 && (
              <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
                {t.noLecturesYet}
              </p>
            )}
            {lectureList.map((e) => (
              <ExamRow key={e._id} exam={e} kind="lecture" />
            ))}
          </div>
        </section>

        {/* Exams section */}
        <section className="mt-10">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">{t.examsSection}</h2>
            <div className="flex gap-2">
              {isAdmin && lectureList.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() => {
                    setPullMode("random");
                    setPerLecture(2);
                    setPullFor({ title: t.newExam, durationMinutes: 60 } as Exam);
                  }}
                >
                  <Sparkles className="size-4" />
                  {t.pullTitle}
                </Button>
              )}
              {isAdmin && (
                <Button variant="outline" size="sm" className="gap-2" onClick={() => openCreate("exam")}>
                  <Plus className="size-4" />
                  {t.newExam}
                </Button>
              )}
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {examList.length === 0 && (
              <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
                {t.noExamsInModule}
              </p>
            )}
            {examList.map((e) => (
              <ExamRow key={e._id} exam={e} kind="exam" />
            ))}
          </div>
        </section>
      </main>

      {/* Create lecture/exam dialog */}
      <Dialog open={createOpen !== null} onOpenChange={(o) => !o && setCreateOpen(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{createOpen === "lecture" ? t.newLecture : t.newExam}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.itemNamePlaceholder}
              autoFocus
            />
            <label className="block text-sm font-medium text-muted-foreground">
              {t.durationMinutesLabel}
              <Input
                type="number"
                min={1}
                value={duration}
                onChange={(e) => setDuration(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1"
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(null)}>
              {t.cancel}
            </Button>
            <Button onClick={() => void submitCreate()} disabled={!title.trim()}>
              {t.create}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Exam settings dialog */}
      <Dialog open={!!settingsFor} onOpenChange={(o) => !o && setSettingsFor(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.settingsTitle}</DialogTitle>
            <DialogDescription className="truncate">{settingsFor?.title}</DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            {/* View mode */}
            <div>
              <p className="text-sm font-medium">{t.viewModeLabel}</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(["slide", "list"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSettings((s) => ({ ...s, viewMode: mode }))}
                    className={
                      settings.viewMode === mode
                        ? "rounded-xl border-2 border-primary bg-primary/5 px-3 py-2.5 text-sm font-medium"
                        : "rounded-xl border border-border px-3 py-2.5 text-sm hover:bg-accent/50"
                    }
                  >
                    {mode === "slide" ? t.viewSlide : t.viewList}
                  </button>
                ))}
              </div>
            </div>
            {/* Timer */}
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">{t.timerLabel}</p>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {settings.timerEnabled ? t.timerOn : t.timerOff}
                </span>
                <Switch
                  checked={settings.timerEnabled}
                  onCheckedChange={(v) => setSettings((s) => ({ ...s, timerEnabled: v }))}
                />
              </div>
            </div>
            {settings.timerEnabled && (
              <label className="block text-sm font-medium text-muted-foreground">
                {t.durationMinutesLabel}
                <Input
                  type="number"
                  min={1}
                  value={duration}
                  onChange={(e) => setDuration(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1"
                />
              </label>
            )}
            {/* Toggles */}
            {(
              [
                ["shuffleQuestions", t.shuffleQuestionsLabel],
                ["shuffleOptions", t.shuffleOptionsLabel],
                ["instantFeedback", t.instantFeedbackLabel],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between">
                <p className="text-sm font-medium">{label}</p>
                <Switch
                  checked={settings[key] as boolean}
                  onCheckedChange={(v) => setSettings((s) => ({ ...s, [key]: v }))}
                />
              </div>
            ))}
            <p className="-mt-3 text-xs text-muted-foreground">{t.instantFeedbackHint}</p>
            {/* Random N */}
            <label className="block text-sm font-medium text-muted-foreground">
              {t.randomNLabel}
              <Input
                type="number"
                min={0}
                value={settings.randomCount}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, randomCount: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="mt-1"
              />
            </label>
            {/* Grading mode */}
            <div>
              <p className="text-sm font-medium">{t.gradingLabel}</p>
              <div className="mt-2 space-y-2">
                {(
                  [
                    ["strict", t.gradingStrict],
                    ["partial", t.gradingPartial],
                    ["negative", t.gradingNegative],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSettings((s) => ({ ...s, gradingMode: mode }))}
                    className={
                      settings.gradingMode === mode
                        ? "block w-full rounded-xl border-2 border-primary bg-primary/5 px-3 py-2.5 text-start text-sm font-medium"
                        : "block w-full rounded-xl border border-border px-3 py-2.5 text-start text-sm hover:bg-accent/50"
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {settings.gradingMode === "negative" && (
              <label className="block text-sm font-medium text-muted-foreground">
                {t.penaltyLabel}
                <Input
                  type="number"
                  step="0.1"
                  min={0}
                  max={1}
                  value={settings.penalty}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, penalty: Math.min(1, Math.max(0, Number(e.target.value) || 0)) }))
                  }
                  className="mt-1"
                />
              </label>
            )}
            {/* Pass mark */}
            <label className="block text-sm font-medium text-muted-foreground">
              {t.passMarkLabel}
              <Input
                type="number"
                min={0}
                max={20}
                value={settings.passMark}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, passMark: Math.min(20, Math.max(0, Number(e.target.value) || 0)) }))
                }
                className="mt-1"
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettingsFor(null)}>
              {t.cancel}
            </Button>
            <Button onClick={() => void submitSettings()}>{t.saveSettings}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pull-from-lectures dialog */}
      <Dialog open={!!pullFor} onOpenChange={(o) => !o && setPullFor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.pullTitle}</DialogTitle>
            <DialogDescription>{t.pullBody}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(["random", "manual"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPullMode(mode)}
                  className={
                    pullMode === mode
                      ? "rounded-xl border-2 border-primary bg-primary/5 px-3 py-2.5 text-sm font-medium"
                      : "rounded-xl border border-border px-3 py-2.5 text-sm hover:bg-accent/50"
                  }
                >
                  {mode === "random" ? t.pullRandom : t.pullManual}
                </button>
              ))}
            </div>
            {pullMode === "random" && (
              <label className="block text-sm font-medium text-muted-foreground">
                {t.perLecture}
                <Input
                  type="number"
                  min={1}
                  value={perLecture}
                  onChange={(e) => setPerLecture(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1"
                />
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPullFor(null)}>
              {t.cancel}
            </Button>
            <Button onClick={() => void submitPull()}>{t.pullCreate}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete exam confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteExamTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.deleteExamBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (deleteId) await removeExam({ examId: deleteId as Id<"exams"> });
                setDeleteId(null);
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
