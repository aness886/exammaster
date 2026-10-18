import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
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
import { useI18n, interpolate } from "@/i18n/i18n";
import { AppShell, PageTitle } from "@/components/AppShell";
import {
  CheckCircle2,
  FileUp,
  Loader2,
  Plus,
  Trash2,
  TriangleAlert,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { parseQuestionText, SAMPLE_QUESTIONS, type ParsedQuestion } from "@/lib/parse-questions";
import {
  extractTextFromFile,
  IMPORT_ACCEPT,
  UnsupportedFileError,
} from "@/lib/extract-text";
import {
  guessColumnMap,
  readStructuredFile,
  rowsToQuestions,
  type ColumnMap,
  type Grid,
} from "@/lib/import-structured";

const LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

const GRADING_MODE_LABELS = {
  strict: { short: "correctionStrictShort", help: "correctionStrictHelp" },
  partial: { short: "correctionPartialShort", help: "correctionPartialHelp" },
  negative: { short: "correctionNegativeShort", help: "correctionNegativeHelp" },
  all_or_nothing: { short: "correctionAllOrNothingShort", help: "correctionAllOrNothingHelp" },
  general: { short: "correctionGeneralShort", help: "correctionGeneralHelp" },
} as const;

type GradingMode = keyof typeof GRADING_MODE_LABELS;

export default function CreateExam() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const createExam = useMutation(api.quality.createExam);

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [duration, setDuration] = useState("30");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [rawText, setRawText] = useState("");
  const [questions, setQuestions] = useState<ParsedQuestion[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [gradingPickerOpen, setGradingPickerOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  // Spreadsheet / HTML-table imports go through the column mapping dialog.
  const [sheet, setSheet] = useState<{ grid: Grid; hasHeader: boolean } | null>(null);
  const [colMap, setColMap] = useState<ColumnMap>({
    question: null,
    options: [],
    answer: null,
    explanation: null,
  });
  const [sheetHasHeader, setSheetHasHeader] = useState(true);

  const [gradingMode, setGradingMode] = useState<GradingMode>("partial");
  const [penalty, setPenalty] = useState("1");
  const [passMark, setPassMark] = useState("10");
  const gradingHelpText = GRADING_MODE_LABELS[gradingMode]?.help;
  const gradingShortLabel = GRADING_MODE_LABELS[gradingMode]?.short;
  const gradingOptions = (Object.keys(GRADING_MODE_LABELS) as GradingMode[]).map(
    (mode) => [mode, GRADING_MODE_LABELS[mode].short, GRADING_MODE_LABELS[mode].help] as const,
  );

  const applyParsed = (text: string) => {
    const { questions: qs, errors } = parseQuestionText(text);
    setQuestions((prev) => [...prev, ...qs]);
    setParseErrors(errors);
  };

  const handleFile = async (file: File) => {
    setImporting(true);
    setImportError(null);
    try {
      // Spreadsheets and HTML tables are read column-by-column instead of
      // through the free-text parser.
      const structured = await readStructuredFile(file);
      if (structured) {
        setSheet(structured);
        setSheetHasHeader(structured.hasHeader);
        setColMap(guessColumnMap(structured.grid, structured.hasHeader));
        setImporting(false);
        return;
      }
      const text = await extractTextFromFile(file);
      if (!text.trim()) {
        setImportError(t.importEmptyError);
      } else {
        applyParsed(text);
        setPasteOpen(true);
      }
    } catch (err) {
      console.error("Import failed:", err);
      setImportError(
        err instanceof UnsupportedFileError ? t.importUnsupported : t.importError,
      );
    } finally {
      setImporting(false);
    }
  };

  const confirmSheetImport = () => {
    if (!sheet) return;
    const { questions: qs, errors } = rowsToQuestions(sheet.grid, colMap, sheetHasHeader);
    if (qs.length === 0) {
      setImportError(t.importFailed);
      return;
    }
    setQuestions((prev) => [...prev, ...qs]);
    setParseErrors(errors);
    setSheet(null);
    setPasteOpen(true);
  };

  const sheetCols = sheet
    ? sheet.grid.reduce((n, r) => Math.max(n, r.length), 0)
    : 0;
  const sheetHeaders =
    sheet && sheetHasHeader && sheet.grid[0]
      ? sheet.grid[0]
      : Array.from({ length: sheetCols }, (_, i) => `${t.option} ${String.fromCharCode(65 + i)}`);
  const previewRows = sheet
    ? (sheetHasHeader ? sheet.grid.slice(1, 4) : sheet.grid.slice(0, 3))
    : [];

  const addBlankQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      { prompt: "", options: ["", "", "", ""], correctIndex: 0 },
    ]);
  };

  const updateQuestion = (qi: number, patch: Partial<ParsedQuestion>) => {
    setQuestions((prev) => prev.map((q, i) => (i === qi ? { ...q, ...patch } : q)));
  };

  const removeQuestion = (qi: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== qi));
  };

  const validQuestions = questions.filter(
    (q) => q.prompt.trim() && q.options.filter((o) => o.trim()).length >= 2,
  );

  const canSave = title.trim() && validQuestions.length > 0 && !saving;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    setSaveError(null);
    try {
      const examId = await createExam({
        title: title.trim(),
        subject: subject.trim() || undefined,
        durationMinutes: Number(duration) || 30,
        questions: validQuestions.map((q) => ({
          prompt: q.prompt.trim(),
          options: q.options.map((o) => o.trim()).filter((o) => o),
          correctIndex: Math.min(q.correctIndex, q.options.filter((o) => o.trim()).length - 1),
          explanation: q.explanation?.trim() || undefined,
        })),
        settings: {
          gradingMode,
          viewMode: "slide",
          timerEnabled: true,
          shuffleQuestions: false,
          shuffleOptions: false,
          randomCount: 0,
          instantFeedback: false,
          penalty:
            Number.isFinite(Number(penalty)) && Number(penalty) >= 0
              ? Number(penalty)
              : 1,
          passMark:
            Number.isFinite(Number(passMark)) && Number(passMark) >= 0
              ? Number(passMark)
              : 10,
        },
      });
      navigate(`/exam/${examId}`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save exam.");
      setSaving(false);
    }
  };

  const durationMinutes = Number(duration) || 30;

  return (
    <AppShell
      width="max-w-4xl"
      crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.createExamTitle }]}
    >
      {/* Animated gradient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      <PageTitle
        icon={<Upload className="size-5" />}
        title={t.createExamTitle}
        subtitle={t.createExamBody}
        actions={
          <Badge variant="outline" className="border-chart-2/30 bg-chart-2/10 text-chart-2">
            {t.adminUpload}
          </Badge>
        }
      />

      {/* Import panel */}
      <Card className="mt-8 card-lift py-0">
        <CardContent className="py-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">{t.importQuestions}</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">{t.importQuestionsBody}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                variant="outline"
                onClick={() => fileRef.current?.click()}
                disabled={importing}
                className="gap-2"
              >
                {importing ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <FileUp className="size-4" />
                )}
                {importing ? t.readingFile : t.importFile}
              </Button>
              {importing ? <Skeleton className="h-1.5 w-full" role="progressbar" /> : null}
              <Button onClick={() => setPasteOpen((o) => !o)} className="gap-2">
                <Plus className="size-4" />
                {pasteOpen ? t.hidePasteBox : t.pasteQuestions}
              </Button>
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept={IMPORT_ACCEPT}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
              e.target.value = "";
            }}
          />

          {pasteOpen && (
            <div className="mt-5">
              <Textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={"1. Which organelle produces ATP?\nA) Ribosome\nB) Mitochondrion\nC) Golgi apparatus\nD) Lysosome\nAnswer: B"}
                className="min-h-40 font-mono text-xs"
              />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={() => applyParsed(rawText)} disabled={!rawText.trim()}>
                  {t.parseAdd}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setRawText(SAMPLE_QUESTIONS)}
                >
                  {t.loadSample}
                </Button>
                <span className="text-xs text-muted-foreground">{t.importFormatsHint}</span>
              </div>
            </div>
          )}

          {importError && (
            <div className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3">
              <p className="flex items-center gap-2 text-sm font-medium text-destructive">
                <TriangleAlert className="size-4" />
                {importError}
              </p>
            </div>
          )}

          {parseErrors.length > 0 && (
            <div className="mt-4 rounded-lg border border-chart-3/40 bg-chart-3/10 p-3">
              <p className="flex items-center gap-2 text-sm font-medium text-chart-3">
                <TriangleAlert className="size-4" />
                {t.skippedQuestions}
              </p>
              <ul className="mt-1.5 list-inside list-disc text-xs text-muted-foreground">
                {parseErrors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Exam meta */}
      {(sheet !== null || importError) && (
        <div className="mt-4 rounded-lg border border-chart-4/30 bg-chart-4/8 p-3">
          <p className="text-sm font-medium text-chart-4">{t.importFormatsHint}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t.importHtmlHint}</p>
        </div>
      )}

      {/* Exam meta */}
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Label htmlFor="exam-title">{t.examTitleLabel}</Label>
          <Input
            id="exam-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t.examTitlePlaceholder}
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="exam-subject">{t.subjectOptional}</Label>
          <Input
            id="exam-subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={t.subjectPlaceholder}
            className="mt-1.5"
          />
        </div>
         <div>
           <Label htmlFor="exam-duration">{t.duration}</Label>
           <Input id="exam-duration" type="number" min="1" value={duration} onChange={(e) => setDuration(e.target.value)} className="mt-1.5" />
         </div>
        <div className="sm:col-span-3">
          <p className="text-xs text-muted-foreground">{t.studentSetsTimeHint}</p>
        </div>
      </div>

      {/* Question list */}
      <div className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">
            {t.questionCountLabel}{" "}
            <span className="ms-1 text-sm font-normal text-muted-foreground">
              ({questions.length})
            </span>
          </h2>
          <Button variant="outline" size="sm" onClick={addBlankQuestion} className="gap-2">
            <Plus className="size-4" />
            {t.addBlankQuestion}
          </Button>
        </div>

        {questions.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-border bg-card/50 py-12 text-center">
            <p className="text-sm text-muted-foreground">{t.noQuestionsYet}</p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {questions.map((q, qi) => {
              const valid =
                q.prompt.trim() && q.options.filter((o) => o.trim()).length >= 2;
              return (
                <Card key={qi} className="border-border/70 py-0">
                  <CardContent className="py-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-xs font-bold text-primary">
                          {qi + 1}
                        </span>
                        {valid ? (
                          <CheckCircle2 className="size-4 text-chart-2" />
                        ) : (
                          <span className="text-xs text-chart-3">{t.needsPromptAndOptions}</span>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        onClick={() => removeQuestion(qi)}
                        aria-label="Remove question"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>

                    <Textarea
                      value={q.prompt}
                      onChange={(e) => updateQuestion(qi, { prompt: e.target.value })}
                      placeholder={t.questionText}
                      className="mt-3 min-h-16"
                    />

                    <div className="mt-3 space-y-2">
                      {q.options.map((opt, oi) => (
                        <div key={oi} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateQuestion(qi, { correctIndex: oi })}
                            className={
                              q.correctIndex === oi
                                ? "flex size-8 shrink-0 items-center justify-center rounded-md bg-chart-2 text-xs font-bold text-white"
                                : "flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-xs font-semibold text-muted-foreground hover:border-chart-2/60"
                            }
                            title={q.correctIndex === oi ? t.correct : `${t.option} ${LETTERS[oi]}`}
                          >
                            {LETTERS[oi]}
                          </button>
                          <Input
                            value={opt}
                            onChange={(e) => {
                              const options = [...q.options];
                              options[oi] = e.target.value;
                              updateQuestion(qi, { options });
                            }}
                            placeholder={`${t.option} ${LETTERS[oi]}`}
                          />
                          {q.correctIndex === oi && (
                            <Badge variant="outline" className="shrink-0 border-chart-2/40 bg-chart-2/10 text-chart-2">
                              {t.correct}
                            </Badge>
                          )}
                        </div>
                      ))}
                      {q.options.length < 6 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            updateQuestion(qi, { options: [...q.options, ""] })
                          }
                          className="gap-1.5 text-xs text-muted-foreground"
                        >
                          <Plus className="size-3.5" />
                          {t.addOption}
                        </Button>
                      )}
                    </div>

                    <div className="mt-3">
                      <Label className="text-xs text-muted-foreground">
                        {t.explanationOptional}
                      </Label>
                      <Input
                        value={q.explanation ?? ""}
                        onChange={(e) => updateQuestion(qi, { explanation: e.target.value })}
                        placeholder={t.explanationPlaceholder}
                        className="mt-1.5"
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {saveError && (
        <p className="mt-4 text-sm text-destructive">{saveError}</p>
      )}

      {/* Sticky save bar */}
      <div className="sticky bottom-4 mt-8 z-30">
        <div className="surface-premium flex items-center justify-between gap-3 rounded-2xl border border-border/60 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="font-bold text-foreground">{validQuestions.length}</span>{" "}
            {validQuestions.length === 1 ? t.validQuestions : t.validQuestionsPlural}
            {" · "}
            {durationMinutes} {t.min}
            {" · "}
            <Badge variant="secondary" className="font-medium">
              {t.gradingLabel}: {t[gradingShortLabel]}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setGradingPickerOpen(true)}
              className="gap-1.5 text-xs"
              title={t[gradingHelpText]}
            >
              {t.gradingLabel}
            </Button>
            <Button onClick={handleSave} disabled={!canSave} className="gap-2">
              {saving ? t.saving : t.createExamBtn}
            </Button>
          </div>
        </div>
      </div>

      {/* ------------------------------------------- column mapping */}
      <Dialog open={!!sheet} onOpenChange={(o) => !o && setSheet(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t.importSheet}</DialogTitle>
            <DialogDescription>{t.importSheetBody}</DialogDescription>
          </DialogHeader>

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {interpolate(t.rowsDetected, {
                n: sheetHasHeader ? Math.max(0, (sheet?.grid.length ?? 1) - 1) : (sheet?.grid.length ?? 0),
              })}
            </p>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={sheetHasHeader}
                onChange={(e) => {
                  setSheetHasHeader(e.target.checked);
                  if (sheet) setColMap(guessColumnMap(sheet.grid, e.target.checked));
                }}
              />
              {t.headerRow}
            </label>
          </div>

          {/* Role → column pickers */}
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["question", t.colQuestion, "question"] as const,
              ["answer", t.colAnswer, "answer"] as const,
              ["explanation", t.colExplanation, "explanation"] as const,
            ].map(([role, label, mapKey]) => (
              <label key={role} className="block text-xs font-semibold text-muted-foreground">
                {label}
                <Select
                  value={colMap[mapKey] === null ? "none" : String(colMap[mapKey])}
                  onValueChange={(v) =>
                    setColMap((m) => ({
                      ...m,
                      [mapKey]: v === "none" ? null : Number(v),
                    }))
                  }
                >
                  <SelectTrigger className="mt-1 h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t.colNone}</SelectItem>
                    {sheetHeaders.map((h, i) => (
                      <SelectItem key={i} value={String(i)}>
                        {h || `#${i + 1}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            ))}
          </div>

          {/* Option columns */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground">{t.colOptions}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Array.from({ length: sheetCols }, (_, i) => i).map((c) => {
                const on = colMap.options.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      setColMap((m) => ({
                        ...m,
                        options: on
                          ? m.options.filter((x) => x !== c)
                          : [...m.options, c].sort((a, b) => a - b),
                      }))
                    }
                    className={
                      on
                        ? "bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
                        : "border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/60"
                    }
                  >
                    {sheetHeaders[c] || `#${c + 1}`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preview */}
          <div className="overflow-x-auto rounded-xl border border-border/70">
            <table className="w-full text-start text-xs">
              <thead className="bg-muted/40">
                <tr>
                  {sheetHeaders.map((h, i) => (
                    <th key={i} className="whitespace-nowrap px-3 py-2 text-start font-bold">
                      {h || `#${i + 1}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewRows.map((r, ri) => (
                  <tr key={ri} className="border-t border-border/50">
                    {sheetHeaders.map((_, ci) => (
                      <td key={ci} className="max-w-[220px] truncate px-3 py-2">
                        {(r[ci] ?? "").trim()}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSheet(null)}>
              {t.cancel}
            </Button>
            <Button
              onClick={confirmSheetImport}
              disabled={colMap.question === null || colMap.options.length < 2}
            >
              {interpolate(t.importFromSheet, {
                n: sheetHasHeader ? Math.max(0, (sheet?.grid.length ?? 1) - 1) : (sheet?.grid.length ?? 0),
              })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Correction system picker */}
      <Dialog open={gradingPickerOpen} onOpenChange={setGradingPickerOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.gradingLabel}</DialogTitle>
            <DialogDescription>{t[gradingHelpText]}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {gradingOptions.map(([mode, label, help]) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setGradingMode(mode);
                  setGradingPickerOpen(false);
                }}
                className={gradingMode === mode
                  ? "rounded-lg is-selected px-3 py-2.5 text-left"
                  : "rounded-lg border border-border px-3 py-2.5 text-left hover:bg-accent/40"}
              >
                <div className="font-medium text-sm text-foreground">{label}</div>
                <p className="mt-0.5 text-xs text-muted-foreground">{help}</p>
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="create-penalty">{t.correctionPenaltyLabel}</Label>
              <Input
                id="create-penalty"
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
              <Label htmlFor="create-passmark">{t.passMarkLabel}</Label>
              <Input
                id="create-passmark"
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
            <Button variant="outline" onClick={() => setGradingPickerOpen(false)}>
              {t.cancel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
                        }
