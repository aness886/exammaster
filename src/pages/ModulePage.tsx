import { useMutation, useQuery } from "convex/react";
import { motion } from "framer-motion";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";

type GradingMode = "strict" | "partial" | "negative" | "all_or_nothing" | "general";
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
import { AnswerSheetArt, EmptyShelfArt, EmptyState } from "@/components/Illustrations";
import {
  BookOpen,
  CalendarRange,
  ClipboardList,
  Copy,
  CopyPlus,
  GripVertical,
  List,
  Pencil,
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

const GRADING_MODE_LABELS = {
  strict: { short: "correctionStrictShort", help: "correctionStrictHelp" },
  partial: { short: "correctionPartialShort", help: "correctionPartialHelp" },
  negative: { short: "correctionNegativeShort", help: "correctionNegativeHelp" },
  all_or_nothing: { short: "correctionAllOrNothingShort", help: "correctionAllOrNothingHelp" },
  general: { short: "correctionGeneralShort", help: "correctionGeneralHelp" },
};

const DEFAULT_SETTINGS: {
  viewMode: "slide" | "list";
  timerEnabled: boolean;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  randomCount: number;
  instantFeedback: boolean;
  gradingMode: NonNullable<Exam["settings"]>["gradingMode"];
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
  penalty: 0,
  passMark: 10,
};

export default function ModulePage() {
  const { moduleId } = useParams<{ moduleId: string }>();
  const navigate = useNavigate();
  const { t } = useI18n();
  const { isAdmin } = useAccess();
  const data = useQuery(
    api.quality.getModule,
    moduleId ? { moduleId: moduleId as Id<"modules"> } : "skip",
  );
  const createExam = useMutation(api.quality.createExam);
  const updateSettings = useMutation(api.quality.updateExamSettings);
  const createFromLectures = useMutation(api.quality.createExamFromLectures);
  const trashExam = useMutation(api.quality.trashExam);
  const reorderExams = useMutation(api.content.reorderExams);
  const duplicateExam = useMutation(api.content.duplicateExam);
  const duplicateModule = useMutation(api.content.duplicateModule);
  const copyTo = useMutation(api.content.copyQuestionsToExam);
  const createTerm = useMutation(api.quality.createTerm);
  const updateTerm = useMutation(api.quality.updateTerm);
  const removeTerm = useMutation(api.quality.removeTerm);
  const setExamTerm = useMutation(api.quality.setExamTerm);

  const [createOpen, setCreateOpen] = useState<null | "lecture" | "exam">(null);
  const [title, setTitle] = useState("");
  const [createKind, setCreateKind] = useState<"lecture" | "exam">("exam");
  const [settingsFor, setSettingsFor] = useState<Exam | null>(null);
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS });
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
  const [renameTermId, setRenameTermId] = useState<string | null>(null);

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
      await createTerm({ moduleId: moduleId as Id<"modules">, title: title.trim() });
      toast.success(t.termAdded);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const submitTerm = async () => {
    if (!termDraft.title.trim() || !moduleId) return;
    try {
      if (renameTermId) {
        await updateTerm({ termId: renameTermId as Id<'terms'>, title: termDraft.title.trim(), kind: termDraft.kind });
      } else {
        await createTerm({ moduleId: moduleId as Id<'modules'>, title: termDraft.title.trim(), kind: termDraft.kind });
        toast.success(t.termAdded);
      }
      setRenameTermId(null);
      setTermsOpen(false);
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
        termId: termId as Id<"terms">,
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
    setCreateKind(kind);
    setCreateOpen(kind);
  };

  const submitCreate = async () => {
    if (!title.trim() || !moduleId || !createOpen) return;
    try {
      const examId = await createExam({
        title: title.trim(),
        durationMinutes: 60,
        moduleId: moduleId as Id<"modules">,
        kind: createKind,
        questions: [],
        settings: {
          ...DEFAULT_SETTINGS,
          gradingMode: settings.gradingMode,
          viewMode: settings.viewMode,
          timerEnabled: settings.timerEnabled,
          shuffleQuestions: settings.shuffleQuestions,
          shuffleOptions: settings.shuffleOptions,
          randomCount: settings.randomCount,
          instantFeedback: settings.instantFeedback,
          passMark: settings.passMark,
        },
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
      await updateSettings({
        examId: settingsFor._id,
        settings,
        sections: [],
      });
      toast.success(t.settingsSaved);
      setSettingsFor(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const submitPull = async () => {
    if (!pullFor || !moduleId) return;
    if (!createFromLectures) return;
    try {
      const examId = await createFromLectures({
        moduleId: moduleId as Id<"modules">,
        title: pullFor.title || t.newExam,
        durationMinutes: 60,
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

  /** Display name for a term kind, from the shared semester/trimester labels. */
  const termKindLabel = (kind: TermKind | undefined) =>
    kind === "year"
      ? t.termsYear
      : kind === "trimester"
        ? t.termsTrimester
        : kind === "custom"
          ? t.termsCustom
          : t.termsSemester;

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
                onClick={() => openCreate("lecture")}
                className="gap-2"
              >
                <Plus className="size-4" />
                {t.newLecture}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => openCreate("exam")}
                className="gap-2"
              >
                <Plus className="size-4" />
                {t.newExam}
              </Button>
            </div>
          ) : null
        }
      />

      {/* Content goes here */}
      <div className="mt-6 space-y-8">
        {/* Terms section */}
        <section aria-labelledby="terms-heading">
          <div className="flex items-center justify-between">
            <h2 id="terms-heading" className="text-lg font-semibold">
              {t.termsTitle}
            </h2>
            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setTermDraft({ title: "", kind: "semester" });
                  setTermsOpen(true);
                }}
                className="gap-2"
              >
                <Plus className="size-4" />
                {t.termsAdd}
              </Button>
            )}
          </div>

          {terms.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.termsNoTerms}</p>
          ) : (
            <div className="mt-4 space-y-3">
              {terms.map((term) => (
                <div
                  key={term._id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium">{term.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {termKindLabel(term.kind)}
                    </span>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    {isAdmin && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 px-2 text-xs"
                          onClick={() => {
                            setTermDraft({ title: term.title, kind: term.kind ?? 'semester' });
                            setRenameTermId(term._id);
                            setTermsOpen(true);
                          }}
                        >
                          <Pencil className="size-3" />
                          {t.rename}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 px-2 text-xs text-destructive"
                          onClick={() => runRemoveTerm(term._id)}
                        >
                          <Trash2 className="size-3" />
                          {t.delete}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Exams */}
        <section aria-labelledby="exams-heading" className="mt-6">
          <div className="flex items-center justify-between">
            <h2 id="exams-heading" className="text-lg font-semibold">
              {t.exams} <span className="text-sm font-normal text-muted-foreground">({examList.length})</span>
            </h2>
          </div>
          {examList.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">{t.termsNoTerms}</p>
          ) : (
            <div className="mt-4 space-y-2">
              {examList.map((exam) => (
                <div key={exam._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 px-4 py-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium">{exam.title}</span>
                      {termById.get(String(exam.termId ?? "")) ? (
                        <Badge variant="outline" className="text-[10px]">
                          {termById.get(String(exam.termId ?? ""))!.title}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isAdmin && terms.length > 0 && (
                      <select
                        className="h-8 rounded-lg border border-border bg-background px-2 text-xs"
                        value={exam.termId ? String(exam.termId) : ""}
                        onChange={(e) => {
                          if (e.target.value) void runSetExamTerm(String(exam._id), e.target.value);
                        }}
                      >
                        <option value="">{t.termsAdd}</option>
                        {terms.map((term) => (
                          <option key={term._id} value={String(term._id)}>{term.title}</option>
                        ))}
                      </select>
                    )}
                    <Button variant="outline" size="sm" onClick={() => navigate(`/exam/${exam._id}`)}>
                      {t.openExam}
                    </Button>
                    {isAdmin && (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => navigate(`/edit/${exam._id}`)}>
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => void runDuplicateExam(exam as any)}>
                          <Copy className="size-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => { if (window.confirm("Delete this page?")) void trashExam({ examId: exam._id }).catch((e) => toast.error(e instanceof Error ? e.message : String(e))); }}>
                          <Trash2 className="size-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Lectures */}
        <section aria-labelledby="lectures-heading" className="mt-6">
          <div className="flex items-center justify-between">
            <h2 id="lectures-heading" className="text-lg font-semibold">
              {t.lectures} <span className="text-sm font-normal text-muted-foreground">({lectureList.length})</span>
            </h2>
          </div>
          {lectureList.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">{t.termsNoTerms}</p>
          ) : (
            <div className="mt-4 space-y-2">
              {lectureList.map((lec) => (
                <div key={lec._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 px-4 py-3">
                  <span className="min-w-0 flex-1 font-medium">{lec.title}</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => navigate(`/exam/${lec._id}`)}>
                      {t.openExam}
                    </Button>
                    {isAdmin && (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => navigate(`/edit/${lec._id}`)}>
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => void runDuplicateExam(lec as any)}>
                          <Copy className="size-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => { if (window.confirm("Delete this page?")) void trashExam({ examId: lec._id }).catch((e) => toast.error(e instanceof Error ? e.message : String(e))); }}>
                          <Trash2 className="size-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

      </div>
      <Dialog open={createOpen !== null} onOpenChange={(open) => { if (!open) setCreateOpen(null); }}>
        <DialogContent className='sm:max-w-sm'>
          <DialogHeader>
            <DialogTitle>{createOpen === 'lecture' ? t.newLecture : t.newExam}</DialogTitle>
          </DialogHeader>
          <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.itemNamePlaceholder} onKeyDown={(e) => { if (e.key === 'Enter') void submitCreate(); }} />
          <DialogFooter>
            <Button variant='outline' onClick={() => setCreateOpen(null)}>{t.cancel}</Button>
            <Button disabled={!title.trim()} onClick={() => void submitCreate()}>{t.create}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={termsOpen} onOpenChange={(open) => { setTermsOpen(open); if (!open) setRenameTermId(null); }}>
        <DialogContent className='sm:max-w-sm'>
          <DialogHeader>
            <DialogTitle>{renameTermId ? t.rename : t.termsAdd}</DialogTitle>
          </DialogHeader>
          <Input autoFocus value={termDraft.title} onChange={(e) => setTermDraft((prev) => ({ ...prev, title: e.target.value }))} placeholder={t.termsPlaceholder} onKeyDown={(e) => { if (e.key === 'Enter') void submitTerm(); }} />
          <Select value={termDraft.kind} onValueChange={(v) => setTermDraft((prev) => ({ ...prev, kind: v as TermKind }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {TERM_KINDS.map((kind) => (
                <SelectItem key={kind} value={kind}>{termKindLabel(kind)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant='outline' onClick={() => setTermsOpen(false)}>{t.cancel}</Button>
            <Button disabled={!termDraft.title.trim()} onClick={() => void submitTerm()}>{renameTermId ? t.rename : t.create}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
