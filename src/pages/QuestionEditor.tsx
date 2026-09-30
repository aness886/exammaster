import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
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
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n, interpolate } from "@/i18n/i18n";
import logo from "@/assets/logo.svg";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { parseQuestionText } from "@/lib/parse-questions";

type Q = {
  prompt: string;
  options: string[];
  correct: number[]; // indexes of correct options
  multi: boolean;
  explanation: string;
  difficulty: "easy" | "medium" | "hard" | "";
  points: number;
};

type QDoc = Doc<"questions">;

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"] as const;

function blankQuestion(): Q {
  return {
    prompt: "",
    options: ["", ""],
    correct: [],
    multi: false,
    explanation: "",
    difficulty: "",
    points: 1,
  };
}

/** Convert stored question docs to the editor shape. */
function fromDoc(q: QDoc): Q {
  const multi = q.multi === true;
  const correct = multi
    ? (q.correctIndexes ?? [q.correctIndex])
    : [q.correctIndex];
  return {
    prompt: q.prompt,
    options: [...q.options],
    correct,
    multi,
    explanation: q.explanation ?? "",
    difficulty: (q.difficulty as Q["difficulty"]) ?? "",
    points: typeof q.points === "number" ? q.points : 1,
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
    };
  });
}

export default function QuestionEditor() {
  const { examId } = useParams<{ examId: string }>();
  const { t } = useI18n();
  const examData = useQuery(
    api.exams.getExam,
    examId ? { examId: examId as Id<"exams"> } : "skip",
  );
  const saveQuestions = useMutation(api.exams.saveExamQuestions);
  const setPublished = useMutation(api.exams.setExamPublished);

  const [questions, setQuestions] = useState<Q[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");

  const exam = examData?.exam;
  const isAdmin = examData?.isAdmin === true;

  // Load once when data arrives; afterwards keep local edits.
  useEffect(() => {
    if (examData && examData.questions && questions === null) {
      setQuestions(examData.questions.map(fromDoc));
    }
  }, [examData, questions]);

  const dirty = useMemo(() => {
    if (!examData?.questions || !questions) return false;
    const orig = examData.questions.map(fromDoc);
    return JSON.stringify(orig) !== JSON.stringify(questions);
  }, [examData, questions]);

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <h1 className="text-2xl font-bold">{t.examNotFound}</h1>
        <Button asChild variant="outline">
          <Link to="/dashboard">{t.backToDashboard}</Link>
        </Button>
      </div>
    );
  }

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
    setQuestions((qs) => [...(qs ?? []), ...imported]);
    toast.success(interpolate(t.importParsed, { n: imported.length }));
    setImportText("");
    setImportOpen(false);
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
        })),
      });
      toast.success(t.questionsSaved);
    } finally {
      setSaving(false);
    }
  };

  if (examData === undefined || !questions) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">{t.loading}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <img src={logo} alt="QuizHall" className="size-8 rounded-lg" />
            <span className="text-[17px] font-bold tracking-tight">QuizHall</span>
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            <ThemeToggle />
            <Button
              size="sm"
              onClick={() => void handleSave()}
              disabled={saving || !dirty}
              className="gap-1.5"
            >
              {t.saveQuestions}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight">{exam?.title}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">{t.editorBody}</p>
          </div>
          <div className="flex items-center gap-2">
            {exam && (
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <Switch
                  checked={exam.published !== false}
                  onCheckedChange={(v) => void setPublished({ examId: exam._id, published: v })}
                />
                {exam.published !== false ? t.passed : t.failed}
              </label>
            )}
          </div>
        </div>
        {dirty && <p className="mt-2 text-xs font-medium text-chart-3">{t.editorUnsaved}</p>}

        <div className="mt-6 flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setQuestions((qs) => [...(qs ?? []), blankQuestion()])}
          >
            <Plus className="size-3.5" />
            {t.addQuestion}
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setImportOpen(true)}>
            <Upload className="size-3.5" />
            {t.bulkImportLabel}
          </Button>
        </div>

        <div className="mt-6 space-y-4">
          {questions.length === 0 && (
            <Card className="border-dashed bg-card/50 shadow-none">
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                {t.noQuestionsYet}
              </CardContent>
            </Card>
          )}
          {questions.map((q, i) => (
            <Card key={i} className="border-border/70 py-0">
              <CardContent className="py-5">
                <div className="flex items-center justify-between">
                  <Badge variant="secondary">{interpolate(t.questionN, { n: i + 1 })}</Badge>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground"
                      disabled={i === 0}
                      onClick={() =>
                        setQuestions((qs) => {
                          if (!qs) return qs;
                          const next = [...qs];
                          [next[i - 1], next[i]] = [next[i], next[i - 1]];
                          return next;
                        })
                      }
                    >
                      <ChevronLeft className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground"
                      disabled={i === questions.length - 1}
                      onClick={() =>
                        setQuestions((qs) => {
                          if (!qs) return qs;
                          const next = [...qs];
                          [next[i + 1], next[i]] = [next[i], next[i + 1]];
                          return next;
                        })
                      }
                    >
                      <ChevronRight className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => setConfirmDelete(i)}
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
                          ? "rounded-xl border-2 border-primary bg-primary/5 px-3 py-2 text-sm font-medium"
                          : "rounded-xl border border-border px-3 py-2 text-sm hover:bg-accent/50"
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
                  {q.options.map((opt, oi) => (
                    <div key={oi} className="flex items-center gap-2">
                      <Checkbox
                        checked={q.correct.includes(oi)}
                        onCheckedChange={() => toggleCorrect(i, oi)}
                        aria-label={t.correct}
                      />
                      <span className="w-5 shrink-0 text-center text-xs font-bold text-muted-foreground">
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
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                        disabled={q.options.length <= 2}
                        onClick={() => removeOption(i, oi)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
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
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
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
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{t.pointsLabel}</p>
                    <Input
                      type="number"
                      min={1}
                      value={q.points}
                      onChange={(e) => patch(i, { points: Math.max(1, Number(e.target.value) || 1) })}
                      className="mt-1 h-9"
                    />
                  </div>
                </div>

                <Textarea
                  value={q.explanation}
                  onChange={(e) => patch(i, { explanation: e.target.value })}
                  placeholder={t.explanationPlaceholder}
                  className="mt-3 min-h-[54px] text-sm"
                />
              </CardContent>
            </Card>
          ))}
        </div>
      </main>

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

      {/* Unused-but-referenced icon keeps tree-shaking honest */}
      <span className="hidden">
        <ArrowLeft className="size-3" />
        <FileDown className="size-3" />
      </span>
    </div>
  );
}
