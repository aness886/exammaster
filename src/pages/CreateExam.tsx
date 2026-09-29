import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useAccess } from "@/hooks/use-access";
import { Button } from "@/components/ui/button";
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
import { useAuth } from "@/hooks/use-auth";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n } from "@/i18n/i18n";
import logo from "@/assets/logo.svg";
import {
  ArrowLeft,
  CheckCircle2,
  FileUp,
  Loader2,
  Plus,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { parseQuestionText, SAMPLE_QUESTIONS, type ParsedQuestion } from "@/lib/parse-questions";
import { extractTextFromFile, IMPORT_ACCEPT } from "@/lib/extract-text";

const LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

export default function CreateExam() {
  const { user } = useAuth();
  const access = useAccess();
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const createExam = useMutation(api.exams.createExam);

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
  const fileRef = useRef<HTMLInputElement>(null);

  const applyParsed = (text: string) => {
    const { questions: qs, errors } = parseQuestionText(text);
    setQuestions((prev) => [...prev, ...qs]);
    setParseErrors(errors);
  };

  const handleFile = async (file: File) => {
    setImporting(true);
    setImportError(null);
    try {
      const text = await extractTextFromFile(file);
      if (!text.trim()) {
        setImportError(t.importEmptyError);
      } else {
        applyParsed(text);
        setPasteOpen(true);
      }
    } catch (err) {
      console.error("Import failed:", err);
      setImportError(t.importError);
    } finally {
      setImporting(false);
    }
  };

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
        durationMinutes: Number(duration),
        questions: validQuestions.map((q) => ({
          prompt: q.prompt.trim(),
          options: q.options.map((o) => o.trim()).filter((o) => o),
          correctIndex: Math.min(q.correctIndex, q.options.filter((o) => o.trim()).length - 1),
          explanation: q.explanation?.trim() || undefined,
        })),
      });
      navigate(`/exam/${examId}`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save exam.");
      setSaving(false);
    }
  };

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
                {t.backToDashboard}
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <Badge variant="outline" className="border-chart-2/30 bg-chart-2/10 text-chart-2">
          {t.adminUpload}
        </Badge>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">{t.createExamTitle}</h1>
        <p className="mt-1 text-muted-foreground">{t.createExamBody}</p>

        {/* Import panel */}
        <Card className="mt-8 border-border/70 py-0">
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
                  <span className="text-xs text-muted-foreground">{t.formatsHint}</span>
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
          <div className="sm:col-span-3">
            <Label>{t.duration}</Label>
            <Select value={duration} onValueChange={setDuration}>
              <SelectTrigger className="mt-1.5 w-full sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["5", "10", "15", "20", "30", "45", "60", "90", "120"].map((m) => (
                  <SelectItem key={m} value={m}>
                    {m} {t.minutes}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
        <div className="sticky bottom-4 mt-8">
          <div className="card-soft flex items-center justify-between px-5 py-3.5">
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{validQuestions.length}</span>{" "}
              {validQuestions.length === 1 ? t.validQuestions : t.validQuestionsPlural} · {duration} {t.min}
            </p>
            <Button onClick={handleSave} disabled={!canSave} className="gap-2">
              {saving ? t.saving : t.createExamBtn}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
