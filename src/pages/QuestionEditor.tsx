import { useAction, useMutation, useQuery } from "convex/react";
import { motion } from "framer-motion";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { AppShell, PageTitle } from "@/components/AppShell";
import { EmptyState, EmptyShelfArt, NotFoundArt } from "@/components/Illustrations";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Check,
  CircleHelp,
  FileText,
  FileUp,
  Plus,
  Save,
  Search,
  Settings2,
  Tag,
  Target,
  Trash2,
  X,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { parseQuestionText } from "@/lib/parse-questions";
import { findDuplicates, withoutDuplicates } from "@/lib/dedupe";
import { GRADING_MODES, type GradingMode } from "@/lib/grading";
import { guessColumnMap, readStructuredFile, rowsToQuestions } from "@/lib/import-structured";
import {
  extractTextFromFile,
  IMPORT_ACCEPT,
  UnsupportedFileError,
} from "@/lib/extract-text";

type Q = {
  // Present only for questions that already exist server-side.
  id?: Id<"questions">;
  prompt: string;
  options: string[];
  correct: number[]; // indexes of correct options
  multi: boolean;
  explanation: string;
  difficulty: "easy" | "medium" | "hard" | "";
  points: number;
  tags: string[];
  // Per-question correction system; "" = inherit the paper's mode.
  gradingMode?: GradingMode | "";
};

type QDoc = Doc<"questions">;

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"] as const;

/** i18n keys for each correction system (mirrors the CreateExam picker). */
const GRADING_MODE_LABELS = {
  strict: { short: "correctionStrictShort", help: "correctionStrictHelp" },
  partial: { short: "correctionPartialShort", help: "correctionPartialHelp" },
  negative: { short: "correctionNegativeShort", help: "correctionNegativeHelp" },
  all_or_nothing: {
    short: "correctionAllOrNothingShort",
    help: "correctionAllOrNothingHelp",
  },
  general: { short: "correctionGeneralShort", help: "correctionGeneralHelp" },
} as const satisfies Record<GradingMode, { short: string; help: string }>;

function blankQuestion(): Q {
  return {
    prompt: "",
    // Five propositions by default (A–E).
    options: ["", "", "", "", ""],
    correct: [],
    multi: false,
    explanation: "",
    difficulty: "",
    points: 1,
    tags: [],
    gradingMode: "",
  };
}

/** Convert stored question docs to the editor shape. */
function fromDoc(q: QDoc): Q {
  const multi = q.multi === true;
  const correct = multi
    ? (q.correctIndexes ?? [q.correctIndex])
    : [q.correctIndex];
  return {
    id: q._id,
    prompt: q.prompt,
    options: [...q.options],
    correct,
    multi,
    explanation: q.explanation ?? "",
    difficulty: (q.difficulty as Q["difficulty"]) ?? "",
    points: typeof q.points === "number" ? q.points : 1,
    tags: [...(q.tags ?? [])],
    gradingMode: q.gradingMode ?? "",
  };
}

function extractFromText(raw: string): Q[] {
  const { questions } = parseQuestionText(raw);
  return questions.map((q) => ({
    prompt: q.prompt,
    options: [...q.options],
    correct: [q.correctIndex],
    multi: false,
    explanation: q.explanation ?? "",
    difficulty: "" as const,
    points: 1,
    tags: [],
  }));
}

function extractFromJson(raw: string): Q[] {
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed)) throw new Error("expected array");
  return parsed.map((item) => {
    const obj = item as Record<string, unknown>;
    const options = (obj.options as string[]) ?? [];
    let correct: number[];
    if (Array.isArray(obj.correctIndexes)) {
      correct = obj.correctIndexes as number[];
    } else if (Array.isArray(obj.correct)) {
      correct = obj.correct as number[];
    } else {
      correct = [Number(obj.correctIndex ?? obj.correct ?? 0)];
    }
    return {
      prompt: String(obj.prompt ?? ""),
      options: [...options],
      correct,
      multi: obj.multi === true || (Array.isArray(obj.correctIndexes) && obj.correctIndexes.length > 1),
      explanation: String(obj.explanation ?? ""),
      difficulty: (obj.difficulty as Q["difficulty"]) ?? "",
      points: typeof obj.points === "number" ? obj.points : 1,
      tags: Array.isArray(obj.tags) ? obj.tags.map((v) => String(v)) : [],
    };
  });
}

export default function QuestionEditor() {
  const { examId } = useParams<{ examId: string }>();
  const { t } = useI18n();
  const examData = useQuery(
    api.quality.getExam,
    examId ? { examId: examId as Id<"exams"> } : "skip",
  );
  const saveQuestions = useMutation(api.quality.saveExamQuestions);
  const setPublished = useMutation(api.exams.setExamPublished);
  const updateExamSettings = useMutation(api.quality.updateExamSettings);
  const announce = useAction(api.notifications.announceExam);
  const trashQuestion = useMutation(api.exams.trashQuestion);

  const [questions, setQuestions] = useState<Q[] | null>(null);
  const [baseline, setBaseline] = useState<string | null>(null);
  const [initFor, setInitFor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [bankOpen, setBankOpen] = useState(false);
  const [bankText, setBankText] = useState("");
  const [pickedIds, setPickedIds] = useState<Set<string>>(new Set());
  const [tagDraft, setTagDraft] = useState<Record<number, string>>({});
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [importing, setImporting] = useState(false);
  const [notifying, setNotifying] = useState(false);
  // Paper-level correction system (the default every question inherits).
  const [gradingOpen, setGradingOpen] = useState(false);
  const [paperMode, setPaperMode] = useState<GradingMode>("partial");
  const [penalty, setPenalty] = useState("1");
  const [passMark, setPassMark] = useState("10");
  const [settingsSeeded, setSettingsSeeded] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const exam = examData?.exam;
  const isAdmin = examData?.isAdmin === true;

  const bankResults = useQuery(
    api.content.searchQuestions,
    bankOpen ? { text: bankText, limit: 40 } : "skip",
  );
  const allTags = useQuery(api.content.listTags);

  const addFromBank = () => {
    if (!bankResults || pickedIds.size === 0) return;
    const byId = new Map(bankResults.map((r) => [r._id as string, r]));
    const added: Q[] = [];
    for (const id of pickedIds) {
      const r = byId.get(id);
      if (!r) continue;
      const correct = r.multi
        ? r.correctIndexes && r.correctIndexes.length > 0
          ? r.correctIndexes
          : [r.correctIndex]
        : [r.correctIndex];
      added.push({
        prompt: r.prompt,
        options: [...r.options],
        correct,
        multi: r.multi === true,
        explanation: r.explanation ?? "",
        difficulty: (r.difficulty as Q["difficulty"]) ?? "",
        points: typeof r.points === "number" ? r.points : 1,
        tags: [...(r.tags ?? [])],
      });
    }
    setQuestions((qs) => [...(qs ?? []), ...added]);
    toast.success(interpolate(t.copiedN, { n: added.length }));
    setPickedIds(new Set());
    setBankOpen(false);
    setBankText("");
  };

  /** Move a question to a new index (drag & drop). */
  const moveQuestion = (from: number, to: number) => {
    if (from === to) return;
    setQuestions((qs) => {
      if (!qs) return qs;
      const next = [...qs];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  // Load once when data arrives; afterwards keep local edits. Trashed
  // questions come back from getExam for admins but stay out of the editor
  // (they are restored from the admin trash tab).
  const liveDocs = useMemo(
    () => (examData?.questions ?? []).filter((q) => q.deletedAt === undefined),
    [examData],
  );
  // Seed the editor as soon as the exam arrives — including when it has zero
  // live questions, so a brand-new lecture opens an empty editor (not a spinner).
  useEffect(() => {
    if (examData === undefined || examData === null || !examId) return;
    if (examData.exam?._id !== examId) return;
    if (initFor === examId) return;
    const seeded = liveDocs.map(fromDoc);
    setInitFor(examId);
    setQuestions(seeded);
    setBaseline(signature(seeded));
  }, [examData, examId, liveDocs, initFor]);

  // Seed the correction-system dialog from the paper's stored settings, once
  // per exam, so reopening it doesn't discard what the admin typed.
  useEffect(() => {
    if (!exam || settingsSeeded === exam._id) return;
    const s = exam.settings ?? {};
    setPaperMode(s.gradingMode ?? "partial");
    setPenalty(String(s.penalty ?? 1));
    setPassMark(String(s.passMark ?? 10));
    setSettingsSeeded(exam._id);
  }, [exam, settingsSeeded]);

  // Compared against the snapshot taken on load / after a successful save, so
  // the save button is live for new exams and for the first added question.
  const dirty = useMemo(
    () => questions !== null && baseline !== null && signature(questions) !== baseline,
    [questions, baseline],
  );

  const patch = (i: number, partial: Partial<Q>) => {
    setQuestions((qs) => qs && qs.map((q, j) => (j === i ? { ...q, ...partial } : q)));
  };

  const setMulti = (i: number, multi: boolean) => {
    setQuestions((qs) =>
      qs &&
      qs.map((q, j) => {
        if (j !== i) return q;
        // When switching to single, keep only the first correct option.
        const correct = multi ? q.correct : q.correct.slice(0, 1);
        return { ...q, multi, correct };
      }),
    );
  };

  const toggleCorrect = (i: number, oi: number) => {
    setQuestions((qs) =>
      qs &&
      qs.map((q, j) => {
        if (j !== i) return q;
        if (q.multi) {
          const correct = q.correct.includes(oi)
            ? q.correct.filter((c) => c !== oi)
            : [...q.correct, oi].sort((a, b) => a - b);
          return { ...q, correct };
        }
        return { ...q, correct: [oi] };
      }),
    );
  };

  const addOption = (i: number) => {
    setQuestions((qs) =>
      qs && qs.map((q, j) => (j === i ? { ...q, options: [...q.options, ""] } : q)),
    );
  };

  const removeOption = (i: number, oi: number) => {
    setQuestions((qs) =>
      qs &&
      qs.map((q, j) => {
        if (j !== i || q.options.length <= 2) return q;
        const options = q.options.filter((_, k) => k !== oi);
        const correct = q.correct
          .filter((c) => c !== oi)
          .map((c) => (c > oi ? c - 1 : c));
        return { ...q, options, correct };
      }),
    );
  };

  const doImport = () => {
    const raw = importText.trim();
    if (!raw) return;
    let imported: Q[] = [];
    try {
      if (raw.startsWith("[")) {
        imported = extractFromJson(raw);
      } else {
        imported = extractFromText(raw);
      }
    } catch {
      toast.error(t.importFailed);
      return;
    }
    if (imported.length === 0) {
      toast.error(t.importFailed);
      return;
    }
    // Never add the same question twice: within this batch or against the paper.
    const hits = findDuplicates(
      imported.map((q) => q.prompt),
      (questions ?? []).map((q) => q.prompt),
    );
    const clean = withoutDuplicates(imported, (q) => q.prompt, hits);
    if (hits.length > 0) {
      toast.warning(interpolate(t.importDuplicatesSkipped, { n: hits.length }));
    }
    if (clean.length === 0) {
      setImportText("");
      setImportOpen(false);
      return;
    }
    setQuestions((qs) => [...(qs ?? []), ...clean]);
    toast.success(interpolate(t.importParsed, { n: clean.length }));
    setImportText("");
    setImportOpen(false);
  };

  /**
   * Import a file straight into the editor: HTML tables / list items, CSV/TSV,
   * Excel and text go through the column mapper; PDF/DOCX/MD via plain text.
   */
  const handleFileImport = async (file: File) => {
    setImporting(true);
    try {
      const structured = await readStructuredFile(file);
      let imported: Q[] = [];
      if (structured) {
        const { questions: qs, errors } = rowsToQuestions(
          structured.grid,
          guessColumnMap(structured.grid, structured.hasHeader),
          structured.hasHeader,
        );
        imported = qs.map((p) => ({
          prompt: p.prompt,
          options: [...p.options],
          correct: [p.correctIndex],
          multi: false,
          explanation: p.explanation ?? "",
          difficulty: "",
          points: 1,
          tags: [],
        }));
        if (errors.length > 0) toast.warning(`${errors.length} skipped`);
      } else {
        const text = (await extractTextFromFile(file)).trim();
        if (!text) {
          toast.error(t.importEmptyError);
          return;
        }
        imported = text.startsWith("[") ? extractFromJson(text) : extractFromText(text);
      }
      if (imported.length === 0) {
        toast.error(t.importFailed);
        return;
      }
      const hits = findDuplicates(
        imported.map((q) => q.prompt),
        (questions ?? []).map((q) => q.prompt),
      );
      const clean = withoutDuplicates(imported, (q) => q.prompt, hits);
      if (hits.length > 0) {
        toast.warning(interpolate(t.importDuplicatesSkipped, { n: hits.length }));
      }
      if (clean.length === 0) return;
      setQuestions((qs) => [...(qs ?? []), ...clean]);
      toast.success(interpolate(t.importParsed, { n: clean.length }));
    } catch (err) {
      console.error("Import failed:", err);
      toast.error(err instanceof UnsupportedFileError ? t.importUnsupported : t.importFailed);
    } finally {
      setImporting(false);
    }
  };

  const handleSave = async () => {
    if (!examId || !questions) return;
    const invalid =
      questions.some((q) => !q.prompt.trim() || q.options.length < 2) ||
      questions.some((q) => q.correct.length === 0);
    if (invalid) {
      toast.error(t.needPrompt);
      return;
    }
    setSaving(true);
    try {
      await saveQuestions({
        examId: examId as Id<"exams">,
        questions: questions.map((q) => ({
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correct[0] ?? 0,
          correctIndexes: q.multi ? q.correct : undefined,
          multi: q.multi,
          explanation: q.explanation || undefined,
          difficulty: q.difficulty || undefined,
          points: q.points,
          tags: q.tags.length ? q.tags : undefined,
          gradingMode: q.gradingMode || undefined,
        })),
      });
      // Snapshot what we just sent so the button switches back to "saved" even
      // before the reactive query catches up.
      setBaseline(signature(questions));
      toast.success(t.questionsSaved);
    } catch {
      toast.error(t.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  /** Persist the paper's correction system + score controls (admin only). */
  const saveGrading = async () => {
    if (!exam) return;
    const parsedPenalty = Number(penalty);
    const parsedPass = Number(passMark);
    try {
      await updateExamSettings({
        examId: exam._id,
        settings: {
          ...(exam.settings ?? {}),
          gradingMode: paperMode,
          penalty:
            Number.isFinite(parsedPenalty) && parsedPenalty >= 0 ? parsedPenalty : 1,
          passMark:
            Number.isFinite(parsedPass) && parsedPass >= 0 ? parsedPass : 10,
        },
      });
      toast.success(t.settingsSaved);
      setGradingOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  // Loading first — the admin/not-found check below must not fire while the
  // exam is still being fetched, or the editor flashes "Exam not found".
  if (examData === undefined || !questions) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">{t.loading}</p>
      </div>
    );
  }

  if (!isAdmin || !exam) {
    return (
      <AppShell width="max-w-4xl">
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <NotFoundArt className="w-64" />
          <h1 className="mt-6 text-heading font-semibold">{t.examNotFound}</h1>
          <Button asChild variant="outline" className="mt-6">
            <Link to="/dashboard">{t.backToDashboard}</Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  const published = exam.published !== false;

  /** Feature 12: email every student holding an active pass about this paper. */
  const notifyStudents = async () => {
    setNotifying(true);
    try {
      const res = await announce({ examId: exam._id });
      if (res.skipped) {
        toast.error(t.notifyNoKey);
      } else if (res.total === 0) {
        toast.info(t.notifyNone);
      } else {
        toast.success(interpolate(t.notifySent, { n: res.sent, total: res.total }));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setNotifying(false);
    }
  };

  return (
    <AppShell
      width="max-w-4xl"
      crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: exam.title }]}
      headerRight={
        <Button
          size="sm"
          onClick={() => void handleSave()}
          disabled={saving || !dirty}
          className="ms-1 gap-1.5"
        >
          <Save className="size-3.5" />
          {saving ? t.saving : t.saveQuestions}
        </Button>
      }
    >
      {/* Animated gradient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      <PageTitle
        icon={<FileText className="size-5" />}
        title={exam.title}
        subtitle={t.editorBody}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              title={t.gradingHelp}
              onClick={() => setGradingOpen(true)}
            >
              <Target className="size-3.5" />
              {t.gradingLabel}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              disabled={notifying || !published}
              title={t.notifyBody}
              onClick={() => void notifyStudents()}
            >
              <Bell className="size-3.5" />
              {notifying ? t.notifySending : t.notifyStudents}
            </Button>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border/70 bg-card px-3.5 py-2 text-sm">
              <span
                className={
                  published
                    ? "font-semibold text-chart-2"
                    : "font-semibold text-muted-foreground"
                }
              >
                {published ? t.published : t.draft}
              </span>
              <Switch
                checked={published}
                onCheckedChange={(v) => void setPublished({ examId: exam._id, published: v })}
              />
            </label>
          </div>
        }
      />

      {dirty && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-chart-3">
          <span className="size-1.5 animate-pulse rounded-full bg-chart-3" />
          {t.editorUnsaved}
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          className="gap-1.5"
          onClick={() => setQuestions((qs) => [...(qs ?? []), blankQuestion()])}
        >
          <Plus className="size-4" />
          {t.addQuestion}
        </Button>
        <Button variant="outline" className="gap-1.5" onClick={() => setImportOpen(true)}>
          <Upload className="size-4" />
          {t.bulkImportLabel}
        </Button>
        <Button variant="outline" className="gap-1.5" onClick={() => setBankOpen(true)}>
          <Search className="size-4" />
          {t.searchBank}
        </Button>
        <Button
          variant="outline"
          className="gap-1.5"
          disabled={importing}
          onClick={() => fileRef.current?.click()}
        >
          <FileUp className="size-4" />
          {importing ? t.readingFile : t.importFile}
        </Button>
        {importing ? <Skeleton className="h-1.5 w-full" role="progressbar" /> : null}
        <input
          ref={fileRef}
          type="file"
          accept={IMPORT_ACCEPT}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void handleFileImport(f);
          }}
        />
        <span className="ms-auto flex items-center gap-1.5 self-center text-xs text-muted-foreground">
          <CircleHelp className="size-3.5" />
          {t.dragToReorder}
        </span>
      </div>

      {/* Sticky save bar — always reachable, also for a brand-new paper. */}
      <div className="sticky bottom-4 z-30 mt-5">
        <div className="surface-premium flex items-center justify-between gap-3 rounded-2xl border border-border/60 px-5 py-3.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-foreground">
              {interpolate(t.questionsCount, { n: questions.length })}
            </p>
            <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
              {dirty ? (
                <>
                  <span className="size-1.5 animate-pulse rounded-full bg-chart-3" />
                  {t.editorUnsaved}
                </>
              ) : (
                <>
                  <Check className="size-3.5 text-chart-2" />
                  {t.questionsSaved}
                </>
              )}
            </p>
          </div>
          <Button
            onClick={() => void handleSave()}
            disabled={saving || !dirty}
            className="shrink-0 gap-1.5"
          >
            <Save className="size-4" />
            {saving ? t.saving : t.saveQuestions}
          </Button>
        </div>
      </div>

      <div className="mt-6 space-y-4">
          {questions.length === 0 && (
            <EmptyState
              art={<EmptyShelfArt className="w-full" />}
              title={t.emptyQuestionsTitle}
              body={t.emptyQuestionsBody}
              action={
                <>
                  <Button
                    className="gap-1.5"
                    onClick={() => setQuestions((qs) => [...(qs ?? []), blankQuestion()])}
                  >
                    <Plus className="size-4" />
                    {t.addQuestion}
                  </Button>
          <Button variant="outline" className="gap-1.5" onClick={() => setImportOpen(true)}>
            <Upload className="size-4" />
            {t.bulkImportLabel}
          </Button>
          <Button
            variant="outline"
            className="gap-1.5"
            disabled={importing}
            onClick={() => fileRef.current?.click()}
          >
            <FileUp className="size-4" />
            {t.importFile}
          </Button>
          <Button variant="outline" className="gap-1.5" onClick={() => setBankOpen(true)}>
            <Search className="size-4" />
            {t.searchBank}
          </Button>
                </>
              }
            />
          )}
          {questions.map((q, i) => (
            <motion.div
              key={i}
              draggable
              onDragStart={() => setDragIndex(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null) moveQuestion(dragIndex, i);
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: Math.min(i, 8) * 0.04 }}
              className={dragIndex === i ? "opacity-50" : ""}
            >
            <Card className="card-lift py-0">
              <CardContent className="py-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      title={t.dragToReorder}
                      className="hidden cursor-grab text-muted-foreground/50 active:cursor-grabbing sm:block"
                    >
                      <svg width="10" height="16" viewBox="0 0 10 16" aria-hidden>
                        {[2, 7, 12].map((y) =>
                          [2, 7].map((x) => (
                            <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" fill="currentColor" />
                          )),
                        )}
                      </svg>
                    </span>
                    <span className="flex size-8 items-center justify-center rounded-xl bg-primary text-xs font-extrabold text-primary-foreground">
                      {i + 1}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground"
                      disabled={i === 0}
                      aria-label={t.moveQuestionUp}
                      onClick={() =>
                        setQuestions((qs) => {
                          if (!qs) return qs;
                          const next = [...qs];
                          [next[i - 1], next[i]] = [next[i], next[i - 1]];
                          return next;
                        })
                      }
                    >
                      <ChevronLeft className="size-3.5 rtl:-scale-x-100" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground"
                      disabled={i === questions.length - 1}
                      aria-label={t.moveQuestionDown}
                      onClick={() =>
                        setQuestions((qs) => {
                          if (!qs) return qs;
                          const next = [...qs];
                          [next[i + 1], next[i]] = [next[i], next[i + 1]];
                          return next;
                        })
                      }
                    >
                      <ChevronRight className="size-3.5 rtl:-scale-x-100" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => setConfirmDelete(i)}
                      aria-label={t.deleteQuestion}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

                <Textarea
                  value={q.prompt}
                  onChange={(e) => patch(i, { prompt: e.target.value })}
                  placeholder={t.questionText}
                  className="mt-3 min-h-[70px] font-medium"
                />

                {/* Type selector */}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {([false, true] as const).map((multi) => (
                    <button
                      key={String(multi)}
                      type="button"
                      onClick={() => setMulti(i, multi)}
                      className={
                        q.multi === multi
                          ? "rounded-xl is-selected px-3 py-2 text-sm font-semibold"
                          : "rounded-xl border border-border px-3 py-2 text-sm transition-colors hover:bg-accent/50"
                      }
                    >
                      {multi ? t.typeMultiple : t.typeSingle}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {q.multi ? t.multiHint : t.singleHint}
                </p>

                {/* Options */}
                <div className="mt-4 space-y-2">
                  {q.options.map((opt, oi) => {
                    const isKey = q.correct.includes(oi);
                    return (
                      <div
                        key={oi}
                        className={
                          isKey
                            ? "flex items-center gap-2 rounded-xl border-2 border-chart-2/50 bg-chart-2/8 p-2 transition-colors"
                            : "flex items-center gap-2 rounded-xl border border-transparent p-2 transition-colors hover:bg-accent/40"
                        }
                      >
                        <Checkbox
                          checked={isKey}
                          onCheckedChange={() => toggleCorrect(i, oi)}
                          aria-label={t.correct}
                        />
                        <span
                          className={
                            isKey
                              ? "flex size-6 shrink-0 items-center justify-center rounded-lg bg-chart-2 text-[11px] font-extrabold text-white"
                              : "w-5 shrink-0 text-center text-xs font-bold text-muted-foreground"
                          }
                        >
                          {LETTERS[oi]}
                        </span>
                        <Input
                          value={opt}
                          onChange={(e) =>
                            setQuestions((qs) =>
                              qs &&
                              qs.map((qq, j) =>
                                j === i
                                  ? {
                                      ...qq,
                                      options: qq.options.map((o, k) => (k === oi ? e.target.value : o)),
                                    }
                                  : qq,
                              ),
                            )
                          }
                          placeholder={`${t.option} ${oi + 1}`}
                          className="border-0 bg-transparent shadow-none focus-visible:ring-0"
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                          disabled={q.options.length <= 2}
                          onClick={() => removeOption(i, oi)}
                          aria-label={t.removeOption}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 gap-1.5 text-muted-foreground"
                  onClick={() => addOption(i)}
                >
                  <Plus className="size-3.5" />
                  {t.addOption}
                </Button>

                {/* Meta row */}
                <div className="mt-4 grid gap-3 border-t border-border/60 pt-4 sm:grid-cols-3">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{t.difficultyLabel}</p>
                    <Select
                      value={q.difficulty}
                      onValueChange={(v) => patch(i, { difficulty: v as Q["difficulty"] })}
                    >
                      <SelectTrigger className="mt-1 h-9">
                        <SelectValue placeholder="—" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="easy">{t.diffEasy}</SelectItem>
                        <SelectItem value="medium">{t.diffMedium}</SelectItem>
                        <SelectItem value="hard">{t.diffHard}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Badge variant={isKeyCount(q) > 0 ? "secondary" : "outline"}>
                      {isKeyCount(q)} {t.correct}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{t.gradingLabel}</p>
                    <Select
                      value={q.gradingMode || "default"}
                      onValueChange={(v) =>
                        patch(i, { gradingMode: v === "default" ? "" : (v as GradingMode) })
                      }
                    >
                      <SelectTrigger className="mt-1 h-9" title={t.gradingHelp}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="default">{t.correctionPaperDefault}</SelectItem>
                        {GRADING_MODES.map((m) => (
                          <SelectItem key={m} value={m}>
                            {t[GRADING_MODE_LABELS[m].short]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Textarea
                  value={q.explanation}
                  onChange={(e) => patch(i, { explanation: e.target.value })}
                  placeholder={t.explanationPlaceholder}
                  className="mt-3 min-h-[54px] text-sm"
                />

                {/* Tags */}
                <div className="mt-3 rounded-xl border border-border/60 bg-muted/30 p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <Tag className="size-3.5" />
                    {t.tags}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {q.tags.map((tag) => (
                      <span
                        key={tag}
                        className="flex items-center gap-1 bg-primary/12 px-2 py-0.5 text-[11px] font-medium text-primary"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => patch(i, { tags: q.tags.filter((x) => x !== tag) })}
                          className="p-0.5 transition-colors hover:bg-primary/20"
                          aria-label={t.delete}
                        >
                          <X className="size-2.5" />
                        </button>
                      </span>
                    ))}
                    <input
                      value={tagDraft[i] ?? ""}
                      onChange={(e) => setTagDraft((d) => ({ ...d, [i]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const v = (tagDraft[i] ?? "").trim().toLowerCase();
                          if (v && !q.tags.includes(v)) patch(i, { tags: [...q.tags, v] });
                          setTagDraft((d) => ({ ...d, [i]: "" }));
                        }
                      }}
                      placeholder={t.addTag}
                      className="min-w-[7rem] flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground/60"
                    />
                  </div>
                  {allTags && allTags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {allTags
                        .filter((x) => !q.tags.includes(x.tag))
                        .slice(0, 6)
                        .map((x) => (
                          <button
                            key={x.tag}
                            type="button"
                            onClick={() => patch(i, { tags: [...q.tags, x.tag] })}
                            className="border border-border px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                          >
                            {x.tag}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
            </motion.div>
          ))}
      </div>

      {/* Search the question bank dialog */}
      <AlertDialog open={bankOpen} onOpenChange={setBankOpen}>
        <AlertDialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.searchBank}</AlertDialogTitle>
            <AlertDialogDescription>{t.searchBankHint}</AlertDialogDescription>
          </AlertDialogHeader>
          <Input
            value={bankText}
            onChange={(e) => {
              setBankText(e.target.value);
              setPickedIds(new Set());
            }}
            placeholder={t.searchBankHint}
          />
          {bankResults && bankResults.length > 0 && (
            <div className="space-y-1.5">
              {bankResults.map((r) => {
                const id = r._id as string;
                const on = pickedIds.has(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      setPickedIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(id)) next.delete(id);
                        else next.add(id);
                        return next;
                      })
                    }
                    className={`flex w-full items-start gap-3 rounded-xl border p-3 text-start transition-colors ${
                      on ? "border-primary/50 bg-primary/5" : "border-border hover:bg-muted/50"
                    }`}
                  >
                    <Checkbox checked={on} className="mt-0.5" tabIndex={-1} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{r.prompt}</span>
                      <span className="mt-1 block truncate text-xs text-muted-foreground">
                        {r.examTitle}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {bankResults && bankResults.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">{t.noBankResults}</p>
          )}
          <AlertDialogFooter>
            <span className="me-auto self-center text-xs text-muted-foreground">
              {interpolate(t.bankResults, { n: pickedIds.size })}
            </span>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction disabled={pickedIds.size === 0} onClick={addFromBank}>
              {t.addSelected}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Correction-system picker: the paper's default + score controls */}
      <Dialog open={gradingOpen} onOpenChange={setGradingOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="size-5 text-primary" />
              {t.gradingLabel}
            </DialogTitle>
            <DialogDescription>{t.gradingHelp}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {GRADING_MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPaperMode(m)}
                className={
                  paperMode === m
                    ? "rounded-lg is-selected px-3 py-2.5 text-left"
                    : "rounded-lg border border-border px-3 py-2.5 text-left hover:bg-accent/40"
                }
              >
                <div className="text-sm font-medium text-foreground">
                  {t[GRADING_MODE_LABELS[m].short]}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {t[GRADING_MODE_LABELS[m].help]}
                </p>
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="correction-penalty">{t.correctionPenaltyLabel}</Label>
              <Input
                id="correction-penalty"
                type="number"
                min={0}
                step={0.25}
                value={penalty}
                onChange={(e) => setPenalty(e.target.value)}
                className="mt-1"
              />
              <p className="mt-1 text-xs text-muted-foreground">{t.correctionPenaltyHelp}</p>
            </div>
            <div>
              <Label htmlFor="correction-passmark">{t.passMarkLabel}</Label>
              <Input
                id="correction-passmark"
                type="number"
                min={0}
                max={20}
                step={1}
                value={passMark}
                onChange={(e) => setPassMark(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGradingOpen(false)}>
              {t.cancel}
            </Button>
            <Button onClick={() => void saveGrading()}>{t.saveSettings}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk import dialog */}
      <AlertDialog open={importOpen} onOpenChange={setImportOpen}>
        <AlertDialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.bulkImportLabel}</AlertDialogTitle>
            <AlertDialogDescription>{t.bulkImportBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            className="min-h-[220px] font-mono text-xs"
            placeholder={`[\n  {"prompt":"...","options":["A","B"],"correctIndexes":[1],"multi":false}\n]`}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={doImport}>{t.parseImport}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete question confirm */}
      <AlertDialog open={confirmDelete !== null} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteQuestionQ}</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const id = questions?.[confirmDelete ?? -1]?.id;
                // A question that already exists server-side goes to the trash
                // (recoverable); a brand-new local one just disappears.
                if (id) void trashQuestion({ questionId: id }).catch(() => {});
                setQuestions((qs) => qs && qs.filter((_, j) => j !== confirmDelete));
                setConfirmDelete(null);
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

/** Content fingerprint for dirty-tracking; the server id is not content. */
function signature(list: Q[]): string {
  return JSON.stringify(
    list.map((q) => [
      q.prompt,
      q.options,
      q.correct,
      q.multi,
      q.explanation,
      q.difficulty,
      q.points,
      q.tags,
      q.gradingMode ?? "",
    ]),
  );
}

/** How many options are currently marked correct. */
function isKeyCount(q: Q): number {
  return q.correct.length;
}
