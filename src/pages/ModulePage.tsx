import { useMutation, useQuery } from "convex/react";
import { motion } from "framer-motion";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { useI18n, interpolate } from "@/i18n/i18n";
import { useAccess } from "@/hooks/use-access";
import { AppShell, PageTitle } from "@/components/AppShell";
import { EmptyShelfArt, EmptyState, TrophyArt } from "@/components/Illustrations";
import {
  BookOpen,
  CalendarRange,
  ClipboardList,
  Copy,
  CopyPlus,
  Eye,
  GripVertical,
  Layers,
  List,
  Plus,
  Settings2,
  Shuffle,
  Sparkles,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

type Exam = Doc<"exams">;
type Term = Doc<"terms">;
/** How a module is split: over a year, by semester, by trimester or custom. */
type TermKind = "year" | "semester" | "trimester" | "custom";

const TERM_KINDS: TermKind[] = ["semester", "trimester", "year", "custom"];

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
  const { t } = useI18n();
  const { isAdmin } = useAccess();
  const data = useQuery(
    api.exams.getModule,
    moduleId ? { moduleId: moduleId as Id<"modules"> } : "skip",
  );
  const createExam = useMutation(api.exams.createExam);
  const updateSettings = useMutation(api.exams.updateExamSettings);
  const createFromLectures = useMutation(api.exams.createExamFromLectures);
  const trashExam = useMutation(api.exams.trashExam);
  const reorderExams = useMutation(api.content.reorderExams);
  const duplicateExam = useMutation(api.content.duplicateExam);
  const duplicateModule = useMutation(api.content.duplicateModule);
  const copyTo = useMutation(api.content.copyQuestionsToExam);
  const createTerm = useMutation(api.exams.createTerm);
  const updateTerm = useMutation(api.exams.updateTerm);
  const removeTerm = useMutation(api.exams.removeTerm);
  const setExamTerm = useMutation(api.exams.setExamTerm);
  const allExams = useQuery(api.exams.listExams, isAdmin ? undefined : "skip");

  const [createOpen, setCreateOpen] = useState<null | "lecture" | "exam">(null);
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState(30);
  const [settingsFor, setSettingsFor] = useState<Exam | null>(null);
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS });
  const [sections, setSections] = useState<
    { title: string; minutes: number; count: number }[]
  >([]);
  const [pullFor, setPullFor] = useState<Exam | null>(null);
  const [pullMode, setPullMode] = useState<"manual" | "random">("random");
  const [perLecture, setPerLecture] = useState(2);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [copyFor, setCopyFor] = useState<Exam | null>(null);
  const [copyTarget, setCopyTarget] = useState<string>("");
  const [termsOpen, setTermsOpen] = useState(false);
  const [termDraft, setTermDraft] = useState<{ title: string; kind: TermKind }>({
    title: "",
    kind: "semester",
  });
  const [termEdit, setTermEdit] = useState<Record<string, string>>({});
  const [deleteTermId, setDeleteTermId] = useState<string | null>(null);

  const moveRow = async (list: Doc<"exams">[], fromId: string, toId: string) => {
    if (fromId === toId) return;
    const ids = list.map((e) => e._id as string);
    const from = ids.indexOf(fromId);
    const to = ids.indexOf(toId);
    if (from < 0 || to < 0) return;
    const next = [...ids];
    next.splice(to, 0, ...next.splice(from, 1));
    try {
      await reorderExams({
        moduleId: moduleId as Id<"modules">,
        orderedIds: next as Id<"exams">[],
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const runDuplicateExam = async (exam: Exam) => {
    try {
      const id = await duplicateExam({ examId: exam._id, title: `${exam.title} (copy)` });
      toast.success(t.duplicated);
      navigate(`/edit/${id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const runDuplicateModule = async () => {
    if (!moduleId) return;
    try {
      const id = await duplicateModule({ moduleId: moduleId as Id<"modules"> });
      toast.success(t.duplicated);
      navigate(`/module/${id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const runCopyTo = async () => {
    if (!copyFor || !copyTarget) return;
    try {
      const added = await copyTo({
        sourceExamId: copyFor._id,
        targetExamId: copyTarget as Id<"exams">,
        questionIds: [],
        all: true,
      });
      toast.success(interpolate(t.copiedN, { n: added }));
      setCopyFor(null);
      setCopyTarget("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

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

  const runCreateTerm = async (title: string, kind: TermKind) => {
    if (!moduleId || !title.trim()) return;
    try {
      await createTerm({ moduleId: moduleId as Id<"modules">, title: title.trim(), kind });
      toast.success(t.termAdded);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const runUpdateTerm = async (termId: string, patch: { title?: string; kind?: TermKind }) => {
    try {
      await updateTerm({ termId: termId as Id<"terms">, ...patch });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const runSetExamTerm = async (examId: string, termId: string | null) => {
    try {
      await setExamTerm({
        examId: examId as Id<"exams">,
        termId: termId ? (termId as Id<"terms">) : null,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const runRemoveTerm = async (termId: string) => {
    try {
      await removeTerm({ termId: termId as Id<"terms"> });
      toast.success(t.termDeleted);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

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
        // createExam requires at least one question, so seed a clearly-marked
        // placeholder. The editor opens immediately so it gets replaced.
        questions: [
          {
            prompt: t.placeholderQuestion,
            options: [t.placeholderOptionA, t.placeholderOptionB],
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
    setSections(
      (exam.sections ?? [])
        .filter((s) => s && s.title)
        .map((s) => ({
          title: String(s.title),
          minutes: Number(s.minutes) || 0,
          count: Number(s.count) || 0,
        })),
    );
    setSettingsFor(exam);
  };

  const patchSection = (
    i: number,
    patch: Partial<{ title: string; minutes: number; count: number }>,
  ) =>
    setSections((prev) => prev.map((s, si) => (si === i ? { ...s, ...patch } : s)));

  const submitSettings = async () => {
    if (!settingsFor) return;
    try {
      // Sections with an empty title or a zero count are dropped so a
      // half-filled editor row can never create a broken plan.
      const cleanSections = sections
        .filter((s) => s.title.trim() && s.minutes > 0 && s.count > 0)
        .map((s) => ({ ...s, title: s.title.trim() }));
      await updateSettings({
        examId: settingsFor._id,
        settings,
        sections: cleanSections,
      });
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
  const terms: Term[] = data.terms ?? [];
  const termById = new Map(terms.map((term) => [term._id as string, term]));

  /**
   * Split a list of papers by semester/trimester. Terms keep their admin order;
   * anything unfiled lands in a trailing "no term" group. Admins see empty
   * terms too (so the structure is visible); students only see filled ones.
   */
  const groupByTerm = (list: Exam[]) => {
    if (terms.length === 0 && list.every((e) => !e.termId)) {
      return [{ key: "", title: "", items: list }];
    }
    const groups: { key: string; title: string; items: Exam[] }[] = terms.map((term) => ({
      key: term._id as string,
      title: term.title,
      items: [],
    }));
    const loose: Exam[] = [];
    for (const item of list) {
      const key = (item.termId ?? "") as string;
      const group = groups.find((g) => g.key === key);
      if (group) group.items.push(item);
      else loose.push(item);
    }
    const out = isAdmin ? groups : groups.filter((g) => g.items.length > 0);
    if (loose.length > 0) out.push({ key: "", title: t.termsNone, items: loose });
    return out;
  };

  const ExamRow = ({
    exam,
    kind,
    index,
    list,
  }: {
    exam: Exam;
    kind: "lecture" | "exam";
    index: number;
    list: Doc<"exams">[];
  }) => {
    const term = exam.termId ? termById.get(exam.termId as string) : undefined;
    return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index, 8) * 0.05 }}
      draggable={isAdmin}
      onDragStart={() => setDragId(exam._id as string)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => {
        if (dragId) void moveRow(list, dragId, exam._id as string);
        setDragId(null);
      }}
      onDragEnd={() => setDragId(null)}
      className={dragId === exam._id ? "opacity-60" : undefined}
    >
      <Card className="card-lift group py-0">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          {isAdmin && (
            <span
              className="hidden shrink-0 cursor-grab text-muted-foreground/50 sm:block"
              title={t.dragToReorder}
            >
              <GripVertical className="size-4" />
            </span>
          )}
          <Link
            to={isAdmin ? `/edit/${exam._id}` : `/exam/${exam._id}`}
            className="flex min-w-0 flex-1 items-start gap-3"
          >
            <span
              className={`flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ring-foreground/10 ${
                kind === "lecture"
                  ? "bg-gradient-to-br from-chart-3/22 to-chart-3/5 text-chart-3"
                  : "bg-gradient-to-br from-primary/18 to-primary/5 text-primary"
              }`}
            >
              {kind === "lecture" ? (
                <BookOpen className="size-[18px]" />
              ) : (
                <ClipboardList className="size-[18px]" />
              )}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate font-bold transition-colors group-hover:text-primary">
                  {exam.title}
                </h3>
                <Badge variant="secondary" className="shrink-0">
                  {interpolate(t.questionsCount, { n: exam.questionCount })}
                </Badge>
                {term && (
                  <Badge
                    variant="outline"
                    className="shrink-0 gap-1 border-primary/30 text-primary"
                  >
                    <CalendarRange className="size-3" />
                    {term.title}
                  </Badge>
                )}
                {exam.published === false && (
                  <Badge variant="outline" className="shrink-0">
                    {t.admin}
                  </Badge>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Timer className="size-3.5" />
                  {exam.settings?.timerEnabled === false
                    ? t.noTimer
                    : `${exam.durationMinutes} ${t.min}`}
                </span>
                <span className="flex items-center gap-1.5">
                  {exam.settings?.viewMode === "list" ? (
                    <List className="size-3.5" />
                  ) : (
                    <Eye className="size-3.5" />
                  )}
                  {exam.settings?.viewMode === "list" ? t.summaryList : t.summarySlide}
                </span>
                {exam.settings?.shuffleQuestions || exam.settings?.shuffleOptions ? (
                  <span className="flex items-center gap-1.5">
                    <Shuffle className="size-3.5" />
                    {t.summaryShuffle}
                  </span>
                ) : null}
                {exam.settings?.instantFeedback && (
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="size-3.5" />
                    {t.feedbackInstant}
                  </span>
                )}
                {exam.sections && exam.sections.length > 0 && (
                  <span className="flex items-center gap-1.5">
                    <Layers className="size-3.5" />
                    {interpolate(t.sectionsCount, { n: exam.sections.length })}
                  </span>
                )}
              </div>
            </div>
          </Link>
          {isAdmin && (
            <div className="flex shrink-0 items-center gap-1">
              {terms.length > 0 && (
                <Select
                  value={exam.termId ?? "none"}
                  onValueChange={(v) =>
                    void runSetExamTerm(exam._id, v === "none" ? null : v)
                  }
                >
                  <SelectTrigger
                    className="h-8 w-[9.5rem] text-xs"
                    aria-label={t.termsLabel}
                  >
                    <CalendarRange className="size-3.5 text-muted-foreground" />
                    <SelectValue placeholder={t.termsNone} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t.termsNone}</SelectItem>
                    {terms.map((term) => (
                      <SelectItem key={term._id} value={term._id as string}>
                        {term.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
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
                className="size-8 text-muted-foreground"
                onClick={() => {
                  setCopyFor(exam);
                  setCopyTarget("");
                }}
                title={t.copyToExam}
                aria-label={t.copyToExam}
              >
                <CopyPlus className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-muted-foreground"
                onClick={() => void runDuplicateExam(exam)}
                title={t.duplicateExam}
                aria-label={t.duplicateExam}
              >
                <Copy className="size-4" />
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
    </motion.div>
    );
  };

  return (
    <AppShell
      width="max-w-5xl"
      crumbs={[
        { label: t.dashboardShort, to: "/dashboard" },
        ...(data.year ? [{ label: data.year.title, to: `/year/${data.module.yearId}` }] : []),
        { label: data.module.title },
      ]}
    >
      <PageTitle
        icon={<BookOpen className="size-5" />}
        title={data.module.title}
        subtitle={`${interpolate(t.lecturesCount, { n: lectureList.length })} · ${interpolate(
          t.examsCount,
          { n: examList.length },
        )}`}
        actions={
          isAdmin ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => {
                  setTermDraft({ title: "", kind: "semester" });
                  setTermsOpen(true);
                }}
              >
                <CalendarRange className="size-4" />
                {t.termsTitle}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => void runDuplicateModule()}
              >
                <Copy className="size-4" />
                {t.duplicateModule}
              </Button>
            </div>
          ) : undefined
        }
      />

      {/* Lectures */}
      <section className="mt-9">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <BookOpen className="size-[18px] text-chart-3" />
            {t.lectures}
          </h2>
          {isAdmin && (
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => openCreate("lecture")}
            >
              <Plus className="size-4" />
              {t.newLecture}
            </Button>
          )}
        </div>
        <div className="mt-4 space-y-3">
          {lectureList.length === 0 ? (
            <EmptyState
              compact
              art={<EmptyShelfArt className="w-full" />}
              title={t.emptyLecturesTitle}
              body={t.emptyLecturesBody}
              action={
                isAdmin ? (
                  <Button onClick={() => openCreate("lecture")} className="gap-2">
                    <Plus className="size-4" />
                    {t.newLecture}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            groupByTerm(lectureList).map((group, gi) => (
              <div key={group.key || "loose"} className={gi > 0 ? "mt-6" : undefined}>
                {group.title && (
                  <div className="mb-2.5 flex items-center gap-2">
                    <span className="h-px flex-1 bg-border/70" />
                    <span className="flex items-center gap-1.5 text-xs font-bold text-primary">
                      <CalendarRange className="size-3.5" />
                      {group.title}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {group.items.length}
                    </span>
                    <span className="h-px flex-1 bg-border/70" />
                  </div>
                )}
                {group.items.length === 0 ? (
                  <p className="py-2 text-center text-xs text-muted-foreground">
                    {t.termsEmptyGroup}
                  </p>
                ) : (
                  group.items.map((e, i) => (
                    <div key={e._id} className={i > 0 ? "mt-3" : undefined}>
                      <ExamRow exam={e} kind="lecture" index={i} list={group.items} />
                    </div>
                  ))
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {/* Exams */}
      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <ClipboardList className="size-[18px] text-primary" />
            {t.examsSection}
          </h2>
          <div className="flex flex-wrap gap-2">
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
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => openCreate("exam")}
              >
                <Plus className="size-4" />
                {t.newExam}
              </Button>
            )}
          </div>
        </div>
        <div className="mt-4 space-y-3">
          {examList.length === 0 ? (
            <EmptyState
              compact
              art={<TrophyArt className="w-full" />}
              title={t.emptyExamsTitle}
              body={t.emptyExamsBody}
              action={
                isAdmin ? (
                  <Button onClick={() => openCreate("exam")} className="gap-2">
                    <Plus className="size-4" />
                    {t.newExam}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            groupByTerm(examList).map((group, gi) => (
              <div key={group.key || "loose"} className={gi > 0 ? "mt-6" : undefined}>
                {group.title && (
                  <div className="mb-2.5 flex items-center gap-2">
                    <span className="h-px flex-1 bg-border/70" />
                    <span className="flex items-center gap-1.5 text-xs font-bold text-primary">
                      <CalendarRange className="size-3.5" />
                      {group.title}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {group.items.length}
                    </span>
                    <span className="h-px flex-1 bg-border/70" />
                  </div>
                )}
                {group.items.length === 0 ? (
                  <p className="py-2 text-center text-xs text-muted-foreground">
                    {t.termsEmptyGroup}
                  </p>
                ) : (
                  group.items.map((e, i) => (
                    <div key={e._id} className={i > 0 ? "mt-3" : undefined}>
                      <ExamRow exam={e} kind="exam" index={i} list={group.items} />
                    </div>
                  ))
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {/* Semesters / trimesters dialog */}
      <Dialog open={termsOpen} onOpenChange={setTermsOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.termsTitle}</DialogTitle>
            <DialogDescription>{t.termsBody}</DialogDescription>
          </DialogHeader>

          {/* Quick add: the usual Algerian splits */}
          <div className="mt-1">
            <p className="text-xs font-semibold text-muted-foreground">
              {t.termsQuickAdd}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["semester", "trimester", "year"] as const).map((kind) =>
                (kind === "year" ? [1] : kind === "semester" ? [1, 2] : [1, 2, 3]).map(
                  (n) => {
                    const preset = `${t[kind === "year" ? "termsYearly" : kind === "semester" ? "termsSemester" : "termsTrimester"]} ${n}`;
                    const exists = terms.some(
                      (term) => term.title.toLowerCase() === preset.toLowerCase(),
                    );
                    return (
                      <Button
                        key={preset}
                        size="sm"
                        variant={exists ? "ghost" : "outline"}
                        disabled={exists}
                        onClick={() => void runCreateTerm(preset, kind)}
                      >
                        {preset}
                      </Button>
                    );
                  },
                ),
              )}
            </div>
          </div>

          {/* Custom term */}
          <div className="mt-4 flex flex-wrap items-end gap-2">
            <div className="min-w-[10rem] flex-1">
              <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
                {t.termsCustomTitle}
              </p>
              <Input
                value={termDraft.title}
                onChange={(e) =>
                  setTermDraft((d) => ({ ...d, title: e.target.value }))
                }
                placeholder={t.termsPlaceholder}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const { title, kind } = termDraft;
                    setTermDraft((d) => ({ ...d, title: "" }));
                    void runCreateTerm(title, kind);
                  }
                }}
              />
            </div>
            <Select
              value={termDraft.kind}
              onValueChange={(v) =>
                setTermDraft((d) => ({ ...d, kind: v as TermKind }))
              }
            >
              <SelectTrigger className="w-[11rem]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TERM_KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {t[`terms${k.charAt(0).toUpperCase()}${k.slice(1)}` as
                      | "termsYear"
                      | "termsSemester"
                      | "termsTrimester"
                      | "termsCustom"]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={() => {
                const { title, kind } = termDraft;
                setTermDraft((d) => ({ ...d, title: "" }));
                void runCreateTerm(title, kind);
              }}
            >
              <Plus className="size-4" />
              {t.termsAdd}
            </Button>
          </div>

          {/* Existing terms */}
          <div className="mt-5 space-y-2.5">
            {terms.length === 0 && (
              <p className="text-sm text-muted-foreground">{t.termsNoTerms}</p>
            )}
            {terms.map((term) => {
              const draft = termEdit[term._id] ?? term.title;
              const count = [...lectureList, ...examList].filter(
                (e) => e.termId === term._id,
              ).length;
              return (
                <div
                  key={term._id}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 p-2.5"
                >
                  <Input
                    value={draft}
                    onChange={(e) =>
                      setTermEdit((prev) => ({ ...prev, [term._id]: e.target.value }))
                    }
                    onBlur={() => {
                      if (draft.trim() && draft !== term.title) {
                        void runUpdateTerm(term._id, { title: draft.trim() });
                      }
                    }}
                    className="h-9 min-w-[9rem] flex-1 text-sm"
                  />
                  <Select
                    value={term.kind ?? "custom"}
                    onValueChange={(v) => void runUpdateTerm(term._id, { kind: v as TermKind })}
                  >
                    <SelectTrigger className="h-9 w-[10.5rem] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TERM_KINDS.map((k) => (
                        <SelectItem key={k} value={k}>
                          {t[`terms${k.charAt(0).toUpperCase()}${k.slice(1)}` as
                            | "termsYear"
                            | "termsSemester"
                            | "termsTrimester"
                            | "termsCustom"]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {interpolate(t.termsPapersN, { n: count })}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-destructive"
                    onClick={() => setDeleteTermId(term._id)}
                    aria-label={t.delete}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete term confirm */}
      <AlertDialog
        open={deleteTermId !== null}
        onOpenChange={(o) => !o && setDeleteTermId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteTermTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.deleteTermBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (deleteTermId) await runRemoveTerm(deleteTermId);
                setDeleteTermId(null);
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
                        : "rounded-xl border border-border px-3 py-2.5 text-sm transition-colors hover:bg-accent/50"
                    }
                  >
                    {mode === "slide" ? t.viewSlide : t.viewList}
                  </button>
                ))}
              </div>
            </div>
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
            <div className="rounded-xl border border-border/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-medium">
                  <Layers className="size-4 text-primary" />
                  {t.sectionsLabel}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 px-2 text-xs"
                  onClick={() =>
                    setSections((prev) => [
                      ...prev,
                      { title: "", minutes: 10, count: 10 },
                    ])
                  }
                >
                  <Plus className="size-3.5" />
                  {t.addSection}
                </Button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{t.sectionsHint}</p>
              {sections.length > 0 && (
                <div className="mt-3 space-y-2">
                  {sections.map((s, i) => (
                    <div
                      key={i}
                      className="grid grid-cols-[1fr_auto] items-end gap-2 rounded-lg border border-border/60 bg-muted/25 p-2"
                    >
                      <div className="grid gap-2 sm:grid-cols-[1fr_84px_84px]">
                        <Input
                          value={s.title}
                          placeholder={t.sectionTitlePlaceholder}
                          onChange={(e) => patchSection(i, { title: e.target.value })}
                          className="h-8 text-sm"
                        />
                        <label className="text-[10px] font-semibold text-muted-foreground">
                          {t.sectionMinutes}
                          <Input
                            type="number"
                            min={1}
                            value={s.minutes || ""}
                            onChange={(e) =>
                              patchSection(i, {
                                minutes: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="h-8 text-sm"
                          />
                        </label>
                        <label className="text-[10px] font-semibold text-muted-foreground">
                          {t.sectionQuestions}
                          <Input
                            type="number"
                            min={1}
                            value={s.count || ""}
                            onChange={(e) =>
                              patchSection(i, {
                                count: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="h-8 text-sm"
                          />
                        </label>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          setSections((prev) => prev.filter((_, si) => si !== i))
                        }
                        aria-label={t.removeSection}
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  ))}
                  <p className="text-xs text-muted-foreground">
                    {interpolate(t.sectionsTotal, {
                      questions: sections.reduce((n, s) => n + (s.count || 0), 0),
                      minutes: sections.reduce((n, s) => n + (s.minutes || 0), 0),
                    })}
                  </p>
                </div>
              )}
            </div>
            <label className="block text-sm font-medium text-muted-foreground">
              {t.randomNLabel}
              <Input
                type="number"
                min={0}
                value={settings.randomCount}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    randomCount: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="mt-1"
              />
            </label>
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
                        : "block w-full rounded-xl border border-border px-3 py-2.5 text-start text-sm transition-colors hover:bg-accent/50"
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
                    setSettings((s) => ({
                      ...s,
                      penalty: Math.min(1, Math.max(0, Number(e.target.value) || 0)),
                    }))
                  }
                  className="mt-1"
                />
              </label>
            )}
            <label className="block text-sm font-medium text-muted-foreground">
              {t.passMarkLabel}
              <Input
                type="number"
                min={0}
                max={20}
                value={settings.passMark}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    passMark: Math.min(20, Math.max(0, Number(e.target.value) || 0)),
                  }))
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
                      : "rounded-xl border border-border px-3 py-2.5 text-sm transition-colors hover:bg-accent/50"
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

      {/* Copy all questions into another exam */}
      <Dialog open={!!copyFor} onOpenChange={(o) => !o && setCopyFor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.copyToExam}</DialogTitle>
            <DialogDescription className="truncate">{copyFor?.title}</DialogDescription>
          </DialogHeader>
          <div className="max-h-64 space-y-1.5 overflow-y-auto">
            {(allExams ?? [])
              .filter((e) => e._id !== copyFor?._id)
              .map((e) => (
                <button
                  key={e._id}
                  type="button"
                  onClick={() => setCopyTarget(e._id as string)}
                  className={`block w-full rounded-xl border px-3 py-2.5 text-start text-sm transition-colors ${
                    copyTarget === e._id
                      ? "border-primary bg-primary/5 font-medium"
                      : "border-border hover:bg-accent/50"
                  }`}
                >
                  <span className="block truncate font-medium">{e.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {interpolate(t.questionsCount, { n: e.questionCount })}
                  </span>
                </button>
              ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCopyFor(null)}>
              {t.cancel}
            </Button>
            <Button disabled={!copyTarget} onClick={() => void runCopyTo()}>
              {t.copyToExam}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete exam confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.moveToTrashTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.moveToTrashBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!deleteId) return;
                try {
                  await trashExam({ examId: deleteId as Id<"exams"> });
                  toast.success(t.moveToTrashDone);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : String(err));
                }
                setDeleteId(null);
              }}
            >
              {t.moveToTrash}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
