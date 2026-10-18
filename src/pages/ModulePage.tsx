import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useI18n, interpolate } from "@/i18n/i18n";
import { useAccess } from "@/hooks/use-access";
import { AppShell, PageTitle } from "@/components/AppShell";
import {
  BookOpen,


  Copy,



  Pencil,
  Plus,




  Trash2,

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
  const trashExam = useMutation(api.quality.trashExam);
  const duplicateExam = useMutation(api.content.duplicateExam);
  const createTerm = useMutation(api.quality.createTerm);
  const updateTerm = useMutation(api.quality.updateTerm);
  const removeTerm = useMutation(api.quality.removeTerm);
  const setExamTerm = useMutation(api.quality.setExamTerm);
  const renameExamMutation = useMutation(api.quality.renameExam);
  const startMock = useMutation(api.mock.startMockAttempt);

  const [createOpen, setCreateOpen] = useState<null | "lecture" | "exam">(null);
  const [title, setTitle] = useState("");
  const [createKind, setCreateKind] = useState<"lecture" | "exam">("exam");
  const [termsOpen, setTermsOpen] = useState(false);
  const [termDraft, setTermDraft] = useState<{ title: string; kind: TermKind }>({
    title: "",
    kind: "semester",
  });
  const [renameTermId, setRenameTermId] = useState<string | null>(null);
  const [renameLectureId, setRenameLectureId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [mockPicked, setMockPicked] = useState<string[]>([]);
  const [mockPerLecture, setMockPerLecture] = useState(5);
  const [mockMinutes, setMockMinutes] = useState(30);
  const [mockBusy, setMockBusy] = useState(false);


  const runDuplicateExam = async (exam: Exam) => {
    try {
      const id = await duplicateExam({ examId: exam._id, title: `${exam.title} (copy)` });
      toast.success(t.duplicated);
      navigate(`/edit/${id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  // Concours blanc: a paper drawn from the lectures of this module.
  const runMock = async () => {
    if (mockPicked.length === 0) return;
    setMockBusy(true);
    try {
      const id = await startMock({
        examIds: mockPicked as Id<"exams">[],
        perLecture: mockPerLecture,
        totalMinutes: mockMinutes,
        timeMode: "countdown",
      });
      navigate(`/take/mock/${id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
      setMockBusy(false);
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
        <h1 className="text-heading font-bold">{t.examNotFound}</h1>
        <Button asChild variant="outline">
          <Link to="/dashboard">{t.backToDashboard}</Link>
        </Button>
      </div>
    );
  }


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


  const submitRename = async () => {
    if (!renameLectureId || !renameTitle.trim()) return;
    try {
      await renameExamMutation({ examId: renameLectureId as Id<"exams">, title: renameTitle.trim() });
      setRenameLectureId(null);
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
        },
      });
      setCreateOpen(null);
      navigate(`/edit/${examId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };




  const examList = data.exams;
  const lectureList = data.lectures;
  const mockLectures = lectureList.filter((l) => (l.questionCount || 0) > 0);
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
      {/* Animated gradient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
      </div>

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
                className="gap-2 bg-card/80 backdrop-blur-sm"
              >
                <Plus className="size-4" />
                {t.newLecture}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => openCreate("exam")}
                className="gap-2 bg-card/80 backdrop-blur-sm"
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
        <section aria-labelledby="terms-heading" className="surface-premium rounded-2xl border border-border/60 p-5">
          <div className="flex items-center justify-between">
            <h2 id="terms-heading" className="text-base font-semibold">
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
                className="gap-2 bg-card/80 backdrop-blur-sm"
              >
                <Plus className="size-4" />
                {t.termsAdd}
              </Button>
            )}
          </div>

          {terms.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">{t.termsNoTerms}</p>
          ) : (
            <div className="mt-4 space-y-2">
              {terms.map((term) => (
                <div
                  key={term._id}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-card/60 px-4 py-3 transition-all hover:border-primary/30 hover:bg-card/90 hover:shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium">{term.title}</span>
                    <span className="rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                      {termKindLabel(term.kind)}
                    </span>
                  </div>
                  <div className="flex shrink-0 gap-1.5 opacity-0 transition-opacity group-hover:opacity-100">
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
                        <Button variant="ghost" size="sm" onClick={() => void runDuplicateExam(exam)}>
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
                    {isAdmin && (
                      <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => { setRenameLectureId(lec._id); setRenameTitle(lec.title); }}>
                        {t.rename}
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={() => navigate(`/exam/${lec._id}`)}>
                      {t.openExam}
                    </Button>
                    {isAdmin && (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => navigate(`/edit/${lec._id}`)}>
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => void runDuplicateExam(lec)}>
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

      {mockLectures.length > 0 && (
        <section className="mt-8 rounded-xl border border-border/70 p-4">
          <h2 className="text-sm font-bold">{t.concoursTitle}</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {mockLectures.map((lec) => {
              const on = mockPicked.includes(lec._id);
              return (
                <button
                  key={lec._id}
                  type="button"
                  onClick={() =>
                    setMockPicked((prev) =>
                      prev.includes(lec._id)
                        ? prev.filter((x) => x !== lec._id)
                        : [...prev, lec._id],
                    )
                  }
                  className={
                    on
                      ? "flex items-center gap-2.5 rounded-xl is-selected px-3 py-2.5 text-start text-sm font-semibold text-primary"
                      : "flex items-center gap-2.5 rounded-xl border border-border px-3 py-2.5 text-start text-sm transition-colors hover:bg-muted/50"
                  }
                >
                  <span className="min-w-0 flex-1 truncate">{lec.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {interpolate(t.concoursAvailable, { n: lec.questionCount || 0 })}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-4">
            <label className="min-w-48 flex-1 text-sm font-semibold">
              {t.concoursPerModule}
              <span className="mt-1.5 flex items-center gap-3">
                <input
                  type="range"
                  min={1}
                  max={20}
                  value={mockPerLecture}
                  onChange={(e) => setMockPerLecture(Number(e.target.value))}
                  className="h-2 w-full accent-[var(--primary)]"
                />
                <span className="w-8 shrink-0 text-center font-mono text-sm font-bold tabular-nums">
                  {mockPerLecture}
                </span>
              </span>
            </label>
            <label className="w-32 text-sm font-semibold">
              {t.setupMinutes}
              <Input
                type="number"
                min={1}
                max={600}
                value={mockMinutes}
                onChange={(e) =>
                  setMockMinutes(Math.max(1, Math.min(600, Number(e.target.value) || 1)))
                }
                className="mt-1.5"
              />
            </label>
            <Button
              onClick={() => void runMock()}
              disabled={mockPicked.length === 0 || mockBusy}
              className="gap-2"
            >
              {t.concoursStart}
            </Button>
          </div>
        </section>
      )}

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
      <Dialog open={renameLectureId !== null} onOpenChange={(open) => { if (!open) setRenameLectureId(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.rename}</DialogTitle>
          </DialogHeader>
          <Input autoFocus value={renameTitle} onChange={(e) => setRenameTitle(e.target.value)} placeholder={t.itemNamePlaceholder} onKeyDown={(e) => { if (e.key === "Enter") void submitRename(); }} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameLectureId(null)}>{t.cancel}</Button>
            <Button disabled={!renameTitle.trim()} onClick={() => void submitRename()}>{t.rename}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

