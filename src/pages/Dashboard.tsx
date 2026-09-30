import { useMutation, useQuery } from "convex/react";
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
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n, interpolate } from "@/i18n/i18n";
import logo from "@/assets/logo.svg";
import {
  GraduationCap,
  History,
  Lock,
  Plus,
  Pencil,
  ShieldCheck,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const access = useAccess();
  const { t, locale } = useI18n();
  const years = useQuery(api.exams.listYears);
  const legacyExams = useQuery(api.exams.listExams);
  const attempts = useQuery(api.exams.listMyAttempts);
  const createYear = useMutation(api.exams.createYear);
  const renameYear = useMutation(api.exams.renameYear);
  const removeYear = useMutation(api.exams.removeYear);
  const removeExam = useMutation(api.exams.removeExam);
  const navigate = useNavigate();

  const [yearDialogOpen, setYearDialogOpen] = useState(false);
  const [yearName, setYearName] = useState("");
  const [editingYear, setEditingYear] = useState<Id<"years"> | null>(null);
  const [deleteYearId, setDeleteYearId] = useState<Id<"years"> | null>(null);
  const [deleteLegacyId, setDeleteLegacyId] = useState<string | null>(null);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const submitYear = async () => {
    if (!yearName.trim()) return;
    if (editingYear) {
      await renameYear({ yearId: editingYear, title: yearName });
    } else {
      await createYear({ title: yearName });
    }
    setYearDialogOpen(false);
    setYearName("");
    setEditingYear(null);
  };

  const done = attempts ?? [];
  const stats =
    done.length > 0
      ? {
          count: done.length,
          avg: Math.round(done.reduce((s, a) => s + (a.score ?? 0), 0) / done.length),
          best: Math.max(...done.map((a) => a.score ?? 0)),
        }
      : null;

  // ---------------------------------------------------------------- header
  const header = (
    <header className="border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/dashboard" className="flex items-center gap-2.5">
          <img src={logo} alt="QuizHall" className="size-8 rounded-lg" />
          <span className="text-[17px] font-bold tracking-tight">QuizHall</span>
        </Link>
        <div className="flex items-center gap-2">
          {access.isAdmin && (
            <Badge className="gap-1 bg-chart-2/15 text-chart-2 hover:bg-chart-2/15">
              <ShieldCheck className="size-3" />
              {t.admin}
            </Badge>
          )}
          <LanguageSwitcher compact />
          <ThemeToggle />
          <Button variant="ghost" onClick={() => void handleSignOut()} className="gap-2">
            {user?.email ?? t.account}
          </Button>
        </div>
      </div>
    </header>
  );

  return (
    <div className="min-h-screen bg-background">
      {header}
      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        {/* Years */}
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{t.yearsTitle}</h1>
            <p className="mt-1 text-muted-foreground">{t.yearsBody}</p>
          </div>
          {access.isAdmin && (
            <Button
              className="gap-2 self-start sm:self-auto"
              onClick={() => {
                setEditingYear(null);
                setYearName("");
                setYearDialogOpen(true);
              }}
            >
              <Plus className="size-4" />
              {t.addYear}
            </Button>
          )}
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {years === undefined && (
            <p className="col-span-full py-10 text-center text-sm text-muted-foreground">{t.loading}</p>
          )}
          {years?.length === 0 && (
            <Card className="col-span-full border-dashed bg-card/50 shadow-none">
              <CardContent className="py-12 text-center">
                <GraduationCap className="mx-auto size-10 text-muted-foreground/50" />
                <p className="mt-3 font-semibold">{access.isAdmin ? t.noExamsYet : t.noExamsPublished}</p>
                <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                  {access.isAdmin ? t.noExamsYetBody : t.noExamsPublishedBody}
                </p>
              </CardContent>
            </Card>
          )}
          {years?.map((y) => (
            <Card
              key={y._id}
              className="group relative border-border/70 py-0 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_-12px_rgba(16,24,40,0.15)]"
            >
              <CardContent className="py-5">
                <Link to={`/year/${y._id}`} className="flex items-start gap-3">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <GraduationCap className="size-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-lg font-bold group-hover:text-primary">{y.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {interpolate(t.selectedCount, { n: y.modules.length })} · {t.modules}
                    </p>
                  </div>
                </Link>
                {access.isAdmin && (
                  <div className="mt-3 flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                      onClick={() => {
                        setEditingYear(y._id);
                        setYearName(y.title);
                        setYearDialogOpen(true);
                      }}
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
          ))}
        </div>

        {/* Student quick stats */}
        {!access.isAdmin && stats && (
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            <StatCard icon={History} label={t.attemptsCompleted} value={stats.count} />
            <StatCard icon={TrendingUp} label={t.averageScore} value={`${stats.avg}%`} />
            <StatCard icon={TrendingUp} label={t.bestScore} value={`${stats.best}%`} />
          </div>
        )}

        {!access.isAdmin && !access.hasAccess && (
          <Card className="mt-6 border-primary/30 bg-primary/5 py-0">
            <CardContent className="flex flex-col items-start justify-between gap-3 py-4 sm:flex-row sm:items-center">
              <p className="text-sm font-semibold">{t.studentNoPass}</p>
              <Button asChild size="sm" className="gap-2 shrink-0">
                <Link to="/pricing">
                  <Lock className="size-4" />
                  {t.buySemesterPass}
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Legacy exam bank (exams created before years/modules) */}
        {legacyExams && legacyExams.filter((e) => !e.moduleId).length > 0 && (
          <section className="mt-12">
            <h2 className="text-lg font-semibold tracking-tight">{t.legacyExams}</h2>
            <div className="mt-4 space-y-3">
              {legacyExams
                .filter((e) => !e.moduleId)
                .map((exam) => (
                  <Card
                    key={exam._id}
                    className="group border-border/70 py-0 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
                  >
                    <CardContent className="flex items-center justify-between gap-4 py-4">
                      <Link
                        to={access.isAdmin ? `/edit/${exam._id}` : access.hasAccess ? `/exam/${exam._id}` : "/pricing"}
                        className="min-w-0 flex-1"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate font-semibold group-hover:text-primary">{exam.title}</h3>
                          {exam.subject && (
                            <Badge variant="secondary" className="shrink-0">
                              {exam.subject}
                            </Badge>
                          )}
                          {!access.isAdmin && !access.hasAccess && (
                            <Badge variant="outline" className="shrink-0 gap-1 border-primary/30 bg-primary/5 text-primary">
                              <Lock className="size-3" />
                              {t.passRequired}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {exam.questionCount} {t.questions} · {exam.durationMinutes} {t.min}
                        </p>
                      </Link>
                      {access.isAdmin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="shrink-0 text-muted-foreground hover:text-destructive"
                          onClick={() => setDeleteLegacyId(exam._id)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
            </div>
          </section>
        )}
      </main>

      {/* Year create / rename dialog */}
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

      {/* Delete year confirm */}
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
                if (deleteYearId) {
                  await removeYear({ yearId: deleteYearId });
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

      {/* Delete legacy exam confirm */}
      <AlertDialog open={!!deleteLegacyId} onOpenChange={(open) => !open && setDeleteLegacyId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteExamTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.deleteExamBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (deleteLegacyId) await removeExam({ examId: deleteLegacyId as Id<"exams"> });
                setDeleteLegacyId(null);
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

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
}) {
  return (
    <Card className="border-border/70 py-0 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <CardContent className="flex items-center gap-4 py-5">
        <div className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-5" />
        </div>
        <div>
          <p className="text-2xl font-bold leading-tight">{value}</p>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}
