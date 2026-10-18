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


  const runDuplicateExam = async (exam: Exam) => {
    try {
      const id = await duplicateExam({ examId: exam._id, title: `${exam.title} (copy)` });
      toast.success(t.duplicated);
      navigate(`/edit/${id}`);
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

