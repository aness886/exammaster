import { useMutation, useQuery } from "convex/react";
import { motion } from "framer-motion";
import { History as HistoryIcon } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { useAccess } from "@/hooks/use-access";
import { useI18n, interpolate } from "@/i18n/i18n";
import { AppShell, PageTitle, StatTile } from "@/components/AppShell";
import { EmptyShelfArt, EmptyState, LockArt } from "@/components/Illustrations";
import { StudyPanel } from "@/components/StudyPanel";
import { ProgressBoard } from "@/components/ProgressBoard";
import {
  BarChart3,
  BookOpen,
  Bookmark,
  ChevronRight,
  Clock,
  GraduationCap,
  Layers,
  Layers3,
  Lock,
  NotebookPen,
  Pencil,
  RotateCcw,
  Plus,
  Settings2,
  Sparkles,
  Target,
  Trash2,
  Trophy,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

const yearTones = [
  "from-primary/20 to-primary/5 text-primary",
  "from-chart-4/20 to-chart-4/5 text-chart-4",
  "from-chart-2/20 to-chart-2/5 text-chart-2",
  "from-chart-3/22 to-chart-3/5 text-chart-3",
];

export default function Dashboard() {
  const { user } = useAuth();
  const access = useAccess();
  const { t } = useI18n();
  const years = useQuery(api.exams.listYears);
  const legacyExams = useQuery(api.exams.listExams);
  const attempts = useQuery(api.exams.listMyAttempts);
  const createYear = useMutation(api.exams.createYear);
  const renameYear = useMutation(api.exams.renameYear);
  const removeYear = useMutation(api.exams.removeYear);
  const trashExam = useMutation(api.exams.trashExam);
  const navigate = useNavigate();

  const [yearDialogOpen, setYearDialogOpen] = useState(false);
  const [yearName, setYearName] = useState("");
  const [editingYear, setEditingYear] = useState<Id<"years"> | null>(null);
  const [deleteYearId, setDeleteYearId] = useState<Id<"years"> | null>(null);
  const [deleteLegacyId, setDeleteLegacyId] = useState<string | null>(null);

  const openYearDialog = (y?: { _id: Id<"years">; title: string }) => {
    setEditingYear(y?._id ?? null);
    setYearName(y?.title ?? "");
    setYearDialogOpen(true);
  };

  const submitYear = async () => {
    if (!yearName.trim()) return;
    try {
      if (editingYear) {
        await renameYear({ yearId: editingYear, title: yearName });
      } else {
        await createYear({ title: yearName });
      }
      setYearDialogOpen(false);
      setYearName("");
      setEditingYear(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const done = attempts ?? [];
  const totalModules = (years ?? []).reduce((s, y) => s + y.moduleCount, 0);
  const totalExams = legacyExams?.length ?? 0;
  const stats =
    done.length > 0
      ? {
          count: done.length,
          avg: Math.round(done.reduce((s, a) => s + (a.score ?? 0), 0) / done.length),
          best: Math.max(...done.map((a) => a.score ?? 0)),
        }
      : null;
  const legacy = (legacyExams ?? []).filter((e) => !e.moduleId);
  const firstName = (user?.name ?? user?.email ?? "").split(/[\s@.]/)[0];
  const study = useQuery(api.study.getStudyStats);
  const setPrefs = useMutation(api.study.setPrefs);
  const bookmarkCount = useQuery(api.study.listBookmarkedQuestionIds);
  const reviewSummary = useQuery(api.review.getReviewSummary);
  const unfinished = useQuery(api.review.listUnfinishedRuns);
  const setRemindersOptIn = useMutation(api.study.setRemindersOptIn);
  const remindersOptIn = study?.remindersOptIn === true;
  const moduleToYear = new Map((years ?? []).map((y) => [y._id as string, y._id]));
  // The nudge only fires when nothing was submitted today.
  const practisedToday =
    (attempts ?? []).some(
      (a) => new Date(a.submittedAt ?? a.startedAt).toDateString() === new Date().toDateString(),
    );

  return (
    <AppShell>
      {/* ------------------------------------------------------------- hero */}
      <section className="card-lift relative overflow-hidden p-6 sm:p-8">
        <div aria-hidden className="grad-bg-soft absolute inset-0" />
        <div
          aria-hidden
          className="absolute -end-16 -top-20 size-64 rounded-full bg-chart-4/15 blur-3xl"
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <Badge variant="outline" className="border-primary/25 bg-background/60 text-primary">
              <Sparkles className="size-3.5" />
              {access.isAdmin ? t.adminHint : t.studentHint}
            </Badge>
            <h1 className="mt-3 text-balance text-2xl font-extrabold tracking-tight sm:text-4xl">
              {firstName ? `${t.welcome}, ${firstName}` : t.yearsTitle}
            </h1>
            <p className="mt-2 max-w-xl text-pretty text-sm text-muted-foreground sm:text-base">
              {t.yearsBody}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {access.isAdmin ? (
                <Button onClick={() => openYearDialog()} className="gap-2">
                  <Plus className="size-4" />
                  {t.addYear}
                </Button>
              ) : access.hasAccess ? (
                <Button asChild className="gap-2">
                  <Link to="/pricing">
                    <Trophy className="size-4" />
                    {t.yourPass}
                  </Link>
                </Button>
              ) : (
                <Button asChild className="gap-2 glow-primary">
                  <Link to="/pricing">
                    <Lock className="size-4" />
                    {t.buySemesterPass}
                  </Link>
                </Button>
              )}
            </div>
          </div>

          <div className="grid w-full shrink-0 gap-3 sm:grid-cols-2 lg:w-80">
            <StatTile
              icon={<Layers className="size-5" />}
              label={t.modules}
              value={years === undefined ? "—" : totalModules}
              tone="primary"
            />
            <StatTile
              icon={<Target className="size-5" />}
              label={t.exams}
              value={legacyExams === undefined ? "—" : totalExams}
              tone="violet"
            />
            {stats && (
              <>
                <StatTile
                  icon={<HistoryIcon className="size-5" />}
                  label={t.attemptsCompleted}
                  value={stats.count}
                  tone="green"
                />
                <StatTile
                  icon={<Trophy className="size-5" />}
                  label={t.bestScore}
                  value={`${stats.best}%`}
                  tone="amber"
                />
              </>
            )}
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------- pass callout */}
      {!access.isAdmin && !access.hasAllYears && (
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mt-6"
        >
          <div className="group relative overflow-hidden rounded-2xl p-6 text-white sm:p-8">
            <div aria-hidden className="grad-bg absolute inset-0" />
            <div
              aria-hidden
              className="absolute inset-0 bg-[radial-gradient(circle_at_85%_10%,rgba(255,255,255,0.3),transparent_55%)]"
            />
            <LockArt className="pointer-events-none absolute -end-6 -bottom-6 hidden w-40 opacity-25 sm:block" />
            <div className="relative flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-md">
                <h2 className="text-xl font-extrabold">{t.passCtaTitle}</h2>
                <p className="mt-1.5 text-sm text-white/85">{t.passCtaBody}</p>
              </div>
              <Button
                asChild
                variant="secondary"
                className="h-11 shrink-0 gap-2 bg-white px-6 text-[#0b2b33] hover:bg-white/90"
              >
                <Link to="/pricing">
                  {t.buySemesterPass}
                  <ChevronRight className="size-4 rtl:-scale-x-100" />
                </Link>
              </Button>
            </div>
          </div>
        </motion.section>
      )}

      {/* ------------------------------------------------------------ years */}
      <section className="mt-10">
        <PageTitle
          icon={<BookOpen className="size-5" />}
          title={t.yearsTitle}
          subtitle={access.isAdmin ? t.adminHint : t.studentHint}
          actions={
            access.isAdmin ? (
              <Button onClick={() => openYearDialog()} className="gap-2">
                <Plus className="size-4" />
                {t.addYear}
              </Button>
            ) : undefined
          }
        />

        {years === undefined ? (
          <YearSkeleton />
        ) : !years || years.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              art={<EmptyShelfArt className="w-full" />}
              title={access.isAdmin ? t.emptyYearsTitle : t.noExamsPublished}
              body={access.isAdmin ? t.emptyYearsBody : t.noExamsPublishedBody}
              action={
                access.isAdmin ? (
                  <Button onClick={() => openYearDialog()} className="gap-2">
                    <Plus className="size-4" />
                    {t.addYear}
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {years.map((y, i) => (
              <motion.div
                key={y._id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: Math.min(i, 6) * 0.06 }}
              >
                <Card
                    className={`card-lift group relative overflow-hidden py-0 ${
                      y.locked && !access.isAdmin ? "opacity-95" : ""
                    }`}
                  >
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -end-12 -top-12 size-40 rounded-full bg-primary/10 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
                  />
                  <CardContent className="relative py-5">
                    <Link to={`/year/${y._id}`} className="flex items-start gap-3.5">
                      <span
                        className={`flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${yearTones[i % yearTones.length]} ring-1 ring-inset ring-foreground/10`}
                      >
                        {y.locked && !access.isAdmin ? (
                          <Lock className="size-5" />
                        ) : (
                          <GraduationCap className="size-5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-bold leading-snug transition-colors group-hover:text-primary">
                          {y.title}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {interpolate(t.modulesCount, { n: y.moduleCount })}
                        </p>
                      </div>
                      <ChevronRight className="mt-3 size-4 shrink-0 text-muted-foreground/50 transition-transform duration-300 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" />
                    </Link>
                    {y.locked && !access.isAdmin && (
                      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/60 pt-3">
                        <span className="text-xs text-muted-foreground">{t.yearLocked}</span>
                        <Button asChild size="sm" className="h-8 shrink-0 gap-1.5 px-3 text-xs">
                          <Link to="/pricing">
                            <Lock className="size-3.5" />
                            {t.buyYearPass}
                          </Link>
                        </Button>
                      </div>
                    )}
                    {!y.locked && !access.isAdmin && (
                      <p className="mt-4 border-t border-border/60 pt-3 text-xs font-medium text-chart-2">
                        {t.yearOwned}
                      </p>
                    )}
                    {access.isAdmin && (
                      <div className="mt-4 flex gap-1 border-t border-border/60 pt-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                          onClick={() => openYearDialog({ _id: y._id, title: y.title })}
                        >
                          <Pencil className="size-3" />
                          {t.rename}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-destructive"
                          onClick={() => setDeleteYearId(y._id)}
                        >
                          <Trash2 className="size-3" />
                          {t.delete}
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* ------------------------------------------------- progress board */}
      {!access.isAdmin && study && study.totalAttempts > 0 && (
        <section className="mt-12">
          <ProgressBoard practisedToday={practisedToday} />
        </section>
      )}

      {/* ------------------------------------------------ study & shortcuts */}
      {!access.isAdmin && study && study.totalAttempts > 0 && (
        <section className="mt-12">
          <PageTitle
            icon={<Sparkles className="size-5" />}
            title={t.studyPanel}
            subtitle={t.welcome}
          />
          <div className="mt-6">
            <StudyPanel
              stats={study}
              onSetGoal={(goal) => void setPrefs({ weeklyGoal: goal })}
              onSetExamDate={(examDate) => void setPrefs({ examDate })}
              onOpenModule={(moduleId) => navigate(`/module/${moduleId}`)}
              remindersOptIn={remindersOptIn}
              onToggleReminders={(optIn) => void setRemindersOptIn({ optIn })}
            />
          </div>
        </section>
      )}

      {/* Unfinished runs: resume rather than silently start a new paper. */}
      {unfinished && unfinished.length > 0 && (
        <section className="mt-8">
          <p className="mb-2 flex items-center gap-2 text-sm font-bold">
            <RotateCcw className="size-4 text-primary" />
            {t.continueRun}
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {unfinished.map((r) => (
              <Button
                key={r.attemptId}
                asChild
                variant="outline"
                className="h-auto w-full items-start justify-start gap-3 py-3"
              >
                <Link
                  to={r.isMock ? `/take/mock/${r.attemptId}` : `/take/${r.attemptId}`}
                  onClick={(e) => {
                    // A real exam run must carry its exam id, which the resume
                    // query deliberately does not leak; go via the exam page.
                    if (!r.isMock) {
                      e.preventDefault();
                      navigate(`/dashboard`);
                    }
                  }}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-chart-4/10 text-primary">
                    <RotateCcw className="size-4" />
                  </span>
                  <span className="min-w-0 text-start whitespace-normal">
                    <span className="block truncate text-sm font-bold">{r.title}</span>
                    <span className="block text-xs font-normal text-muted-foreground">
                      {interpolate(t.unfinishedProgress, {
                        answered: r.answered,
                        total: r.total,
                      })}
                    </span>
                  </span>
                </Link>
              </Button>
            ))}
          </div>
        </section>
      )}

      {!access.isAdmin && (
        <section className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Button asChild variant="outline" className="h-auto w-full items-start justify-start gap-3 py-4">
            <Link to="/missed">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-destructive/20 to-destructive/5 text-destructive">
                <NotebookPen className="size-4" />
              </span>
              <span className="min-w-0 text-start whitespace-normal">
                <span className="block text-sm font-bold">
                  {t.missedNav}
                  {(reviewSummary?.missed ?? 0) > 0 && (
                    <span className="ms-1.5 text-xs font-normal text-muted-foreground">
                      {reviewSummary?.missed}
                    </span>
                  )}
                </span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {(reviewSummary?.due ?? 0) > 0
                    ? interpolate(t.missedDueCount, { n: reviewSummary?.due ?? 0 })
                    : t.missedBody}
                </span>
              </span>
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-auto w-full items-start justify-start gap-3 py-4">
            <Link to="/flashcards">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-chart-3/22 to-chart-3/5 text-chart-3">
                <Layers3 className="size-4" />
              </span>
              <span className="min-w-0 text-start whitespace-normal">
                <span className="block text-sm font-bold">{t.flashcards}</span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {t.flashcardsBody}
                </span>
              </span>
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-auto w-full items-start justify-start gap-3 py-4">
            <Link to="/bookmarks">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-chart-4/22 to-chart-4/5 text-chart-4">
                <Bookmark className="size-4" />
              </span>
              <span className="min-w-0 text-start whitespace-normal">
                <span className="block text-sm font-bold">
                  {t.bookmarks}
                  {(bookmarkCount?.length ?? 0) > 0 && (
                    <span className="ms-1.5 text-xs font-normal text-muted-foreground">
                      {bookmarkCount?.length}
                    </span>
                  )}
                </span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {t.bookmarksBody}
                </span>
              </span>
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-auto w-full items-start justify-start gap-3 py-4">
            <Link to="/stats">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-chart-2/22 to-chart-2/5 text-chart-2">
                <BarChart3 className="size-4" />
              </span>
              <span className="min-w-0 text-start whitespace-normal">
                <span className="block text-sm font-bold">{t.myStats}</span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {t.statsScoreTrend}
                </span>
              </span>
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-auto w-full items-start justify-start gap-3 py-4">
            <Link to="/pricing">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 text-primary">
                <Trophy className="size-4" />
              </span>
              <span className="min-w-0 text-start whitespace-normal">
                <span className="block text-sm font-bold">{t.yourPass}</span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {t.paymentHistory}
                </span>
              </span>
            </Link>
          </Button>
        </section>
      )}

      {access.isAdmin && (
        <section className="mt-10 grid gap-3 sm:grid-cols-2">
          <Button asChild variant="outline" className="h-auto w-full items-start justify-start gap-3 py-4">
            <Link to="/admin">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 text-primary">
                <Settings2 className="size-4" />
              </span>
              <span className="min-w-0 text-start whitespace-normal">
                <span className="block text-sm font-bold">{t.adminConsole}</span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {t.studentProgress}
                </span>
              </span>
            </Link>
          </Button>
        </section>
      )}

      {/* ----------------------------------------------- legacy exam bank */}
      {legacy.length > 0 && (
        <section className="mt-12">
          <PageTitle icon={<Layers className="size-5" />} title={t.legacyExams} />
          <div className="mt-6 space-y-3">
            {legacy.map((exam, i) => (
              <motion.div
                key={exam._id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: Math.min(i, 8) * 0.04 }}
              >
                <Card className="card-lift py-0">
                  <CardContent className="flex items-center justify-between gap-4 py-4">
                    <Link
                      to={
                        access.isAdmin
                          ? `/edit/${exam._id}`
                          : access.hasAccess
                            ? `/exam/${exam._id}`
                            : "/pricing"
                      }
                      className="min-w-0 flex-1"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-bold">{exam.title}</h3>
                        {exam.subject && <Badge variant="secondary">{exam.subject}</Badge>}
                        {!access.isAdmin && !access.hasAccess && (
                          <Badge
                            variant="outline"
                            className="gap-1 border-primary/30 bg-primary/5 text-primary"
                          >
                            <Lock className="size-3" />
                            {t.passRequired}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Target className="size-3.5" />
                          {exam.questionCount} {t.questions}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Clock className="size-3.5" />
                          {t.studentSetsTime}
                        </span>
                      </p>
                    </Link>
                    {access.isAdmin ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteLegacyId(exam._id)}
                        aria-label={t.delete}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    ) : (
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground/50 rtl:-scale-x-100" />
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* --------------------------------------------------- year dialog */}
      <Dialog open={yearDialogOpen} onOpenChange={setYearDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingYear ? t.renameYear : t.addYear}</DialogTitle>
          </DialogHeader>
          <Input
            value={yearName}
            onChange={(e) => setYearName(e.target.value)}
            placeholder={t.yearNamePlaceholder}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") void submitYear();
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setYearDialogOpen(false)}>
              {t.cancel}
            </Button>
            <Button onClick={() => void submitYear()} disabled={!yearName.trim()}>
              {editingYear ? t.rename : t.create}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* --------------------------------------------- delete year confirm */}
      <AlertDialog open={!!deleteYearId} onOpenChange={(open) => !open && setDeleteYearId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteYearQ}</AlertDialogTitle>
            <AlertDialogDescription>{t.deleteYearBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!deleteYearId) return;
                try {
                  await removeYear({ yearId: deleteYearId });
                  toast.success(t.yearDeleted);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : String(err));
                }
                setDeleteYearId(null);
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ------------------------------------------- delete legacy confirm */}
      <AlertDialog
        open={!!deleteLegacyId}
        onOpenChange={(open) => !open && setDeleteLegacyId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.moveToTrashTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.moveToTrashBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!deleteLegacyId) return;
                try {
                  await trashExam({ examId: deleteLegacyId as Id<"exams"> });
                  toast.success(t.moveToTrashDone);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : String(err));
                }
                setDeleteLegacyId(null);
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

function YearSkeleton() {
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="card-soft h-28 animate-pulse bg-muted/50"
          style={{ animationDelay: `${i * 0.12}s` }}
        />
      ))}
    </div>
  );
}
