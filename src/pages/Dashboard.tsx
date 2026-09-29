import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
import { useAuth } from "@/hooks/use-auth";
import { useAccess } from "@/hooks/use-access";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n, formatDZD } from "@/i18n/i18n";
import logo from "@/assets/logo.svg";
import {
  BookOpen,
  FileText,
  History,
  Lock,
  Plus,
  ShieldCheck,
  Timer,
  Trash2,
  TrendingUp,
  Target,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

type Exam = Doc<"exams">;

function ExamRow({ exam, locked }: { exam: Exam; locked: boolean }) {
  const { t } = useI18n();
  return (
    <Card className="group border-border/70 py-0 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_-12px_rgba(16,24,40,0.15)]">
      <CardContent className="flex items-center justify-between gap-4">
        <Link to={locked ? "/pricing" : `/exam/${exam._id}`} className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate font-semibold group-hover:text-primary">{exam.title}</h3>
            {exam.subject && (
              <Badge variant="secondary" className="shrink-0">
                {exam.subject}
              </Badge>
            )}
            {locked && (
              <Badge variant="outline" className="shrink-0 gap-1 border-primary/30 bg-primary/5 text-primary">
                <Lock className="size-3" />
                {t.passRequired}
              </Badge>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <FileText className="size-3.5" />
              {exam.questionCount} {t.questions}
            </span>
            <span className="flex items-center gap-1.5">
              <Timer className="size-3.5" />
              {exam.durationMinutes} {t.min}
            </span>
          </div>
        </Link>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const access = useAccess();
  const { t, locale } = useI18n();
  const adminExists = useQuery(api.admin.adminExists);
  const overview = useQuery(api.admin.getOverview);
  const exams = useQuery(api.exams.listExams);
  const attempts = useQuery(api.exams.listMyAttempts);
  const users = useQuery(api.admin.listUsers);
  const removeExam = useMutation(api.exams.removeExam);
  const grantPass = useMutation(api.admin.grantPass);
  const claimAdmin = useMutation(api.admin.claimAdmin);
  const navigate = useNavigate();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const handleClaimAdmin = async () => {
    try {
      await claimAdmin({});
    } catch {
      // another admin already exists — ignore
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    await removeExam({ examId: deleteId as Id<"exams"> });
    setDeleteId(null);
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

  // ---------------------------------------------------------------- admin view
  if (access.isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <HeaderBar
          email={user?.email}
          onSignOut={handleSignOut}
          roleBadge={
            <Badge className="gap-1 bg-chart-2/15 text-chart-2 hover:bg-chart-2/15">
              <ShieldCheck className="size-3" />
              Admin
            </Badge>
          }
        />
        <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
          <div className="flex flex-col gap-1">
            <h1 className="text-3xl font-bold tracking-tight">{t.adminConsole}</h1>
            <p className="text-muted-foreground">{t.adminConsoleBody}</p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-4">
            <StatCard icon={BookOpen} label={t.statExams} value={overview?.examCount ?? 0} />
            <StatCard icon={Users} label={t.statStudents} value={overview?.studentCount ?? 0} />
            <StatCard icon={History} label={t.statAttempts} value={overview?.attemptCount ?? 0} />
            <StatCard
              icon={Target}
              label={t.statRevenue}
              value={formatDZD(overview?.revenueCents ?? 0, locale)}
            />
          </div>

          <div className="mt-10">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight">{t.examBank}</h2>
              <Button asChild size="sm" className="gap-2">
                <Link to="/create">
                  <Plus className="size-4" />
                  {t.uploadExam}
                </Link>
              </Button>
            </div>
            <div className="mt-4 space-y-3">
              {exams === undefined && (
                <p className="py-10 text-center text-sm text-muted-foreground">{t.loading}</p>
              )}
              {exams && exams.length === 0 && (
                <Card className="border-dashed bg-card/50 shadow-none">
                  <CardContent className="py-12 text-center">
                    <p className="font-semibold">{t.noExamsYet}</p>
                    <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                      {t.noExamsYetBody}
                    </p>
                    <Button asChild className="mt-5 gap-2">
                      <Link to="/create">
                        <Plus className="size-4" />
                        {t.uploadExam}
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              )}
              {exams?.map((exam) => (
                <div key={exam._id} className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <ExamRow exam={exam} locked={false} />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="mt-1 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => setDeleteId(exam._id)}
                    aria-label={`Delete ${exam.title}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
            <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.deleteExamTitle}</AlertDialogTitle>
              <AlertDialogDescription>{t.deleteExamBody}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                className="bg-destructive text-white hover:bg-destructive/90"
              >
                {t.delete}
              </AlertDialogAction>
            </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Students & passes */}
          <div className="mt-10">
            <h2 className="text-lg font-semibold tracking-tight">{t.studentsPasses}</h2>
            <div className="mt-4 overflow-hidden rounded-xl border border-border/70">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/70 bg-muted/50 text-start text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-2.5 text-start font-semibold">{t.tableStudent}</th>
                    <th className="px-4 py-2.5 text-start font-semibold">{t.tablePassStatus}</th>
                    <th className="px-4 py-2.5 text-end font-semibold">{t.tableGrant}</th>
                  </tr>
                </thead>
                <tbody>
                  {users === undefined && (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">
                        {t.loading}
                      </td>
                    </tr>
                  )}
                  {users?.filter((u) => u.appRole !== "admin").length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">
                        {t.noStudentsYet}
                      </td>
                    </tr>
                  )}
                  {users
                    ?.filter((u) => u.appRole !== "admin")
                    .map((u) => {
                      const active =
                        typeof u.accessUntil === "number" && u.accessUntil > Date.now();
                      return (
                        <tr key={u._id} className="border-b border-border/60 last:border-0">
                          <td className="px-4 py-3">
                            <p className="font-medium">{u.email}</p>
                            {u.name && <p className="text-xs text-muted-foreground">{u.name}</p>}
                          </td>
                          <td className="px-4 py-3">
                            {active ? (
                              <span className="text-xs font-medium text-chart-2">
                                {t.passActiveUntil}{" "}
                                {new Date(u.accessUntil!).toLocaleDateString(locale, {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                })}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">{t.noActivePass}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-end">
                            <div className="flex justify-end gap-1.5">
                              {[30, 150].map((d) => (
                                <Button
                                  key={d}
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2.5 text-xs"
                                  onClick={() => void grantPass({ userId: u._id, days: d })}
                                >
                                  +{d}d
                                </Button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t.grantDaysHint}</p>
          </div>
        </main>
      </div>
    );
  }

  // -------------------------------------------------------------- student view
  return (
    <div className="min-h-screen bg-background">
      <HeaderBar email={user?.email} onSignOut={handleSignOut} />
      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {t.welcome}
              {user?.name ? `, ${user.name}` : ""}
            </h1>
            <p className="mt-1 text-muted-foreground">
              {access.hasAccess
                ? `${t.studentPassActive} ${
                    access.accessUntil
                      ? new Date(access.accessUntil).toLocaleDateString(locale, {
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })
                      : ""
                  }.`
                : t.studentNoPass}
            </p>
          </div>
          {!access.hasAccess && (
            <Button asChild size="lg" className="gap-2">
              <Link to="/pricing">
                <Lock className="size-4" />
                {t.buySemesterPass}
              </Link>
            </Button>
          )}
        </div>

        {stats && (
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <StatCard icon={History} label={t.attemptsCompleted} value={stats.count} />
            <StatCard icon={TrendingUp} label={t.averageScore} value={`${stats.avg}%`} />
            <StatCard icon={Target} label={t.bestScore} value={`${stats.best}%`} />
          </div>
        )}

        {/* One-time admin bootstrap: first account on the site can claim admin. */}
        {adminExists === false && (
          <Card className="mt-6 border-primary/30 bg-primary/5 py-0">
            <CardContent className="flex flex-col items-start justify-between gap-3 py-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold">{t.noAdminYet}</p>
                <p className="text-sm text-muted-foreground">{t.noAdminBody}</p>
              </div>
              <Button onClick={handleClaimAdmin} size="sm" className="gap-2 shrink-0">
                <ShieldCheck className="size-4" />
                {t.claimAdmin}
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="mt-10 grid gap-8 lg:grid-cols-5">
          <section className="lg:col-span-3">
            <h2 className="text-lg font-semibold tracking-tight">{t.exams}</h2>
            <div className="mt-4 space-y-3">
              {exams === undefined && (
                <p className="py-10 text-center text-sm text-muted-foreground">{t.loading}</p>
              )}
              {exams && exams.length === 0 && (
                <Card className="border-dashed bg-card/50 shadow-none">
                  <CardContent className="py-12 text-center">
                    <p className="font-semibold">{t.noExamsPublished}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{t.noExamsPublishedBody}</p>
                  </CardContent>
                </Card>
              )}
              {exams?.map((exam) => (
                <ExamRow key={exam._id} exam={exam} locked={!access.hasAccess} />
              ))}
            </div>
          </section>

          <section className="lg:col-span-2">
            <h2 className="text-lg font-semibold tracking-tight">{t.recentAttempts}</h2>
            <div className="mt-4 space-y-3">
              {attempts !== undefined && attempts.length === 0 && (
                <Card className="border-border/70 bg-card/50 shadow-none">
                  <CardContent className="py-8 text-center text-sm text-muted-foreground">
                    {t.sitAnExam}
                  </CardContent>
                </Card>
              )}
              {attempts?.slice(0, 8).map((attempt) => (
                <Link key={attempt._id} to={`/result/${attempt._id}`}>
                  <Card className="border-border/70 py-0 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_-12px_rgba(16,24,40,0.15)]">
                    <CardContent className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">
                          {t.score} <span className="text-primary">{attempt.score ?? 0}%</span>
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {new Date(attempt.submittedAt ?? attempt.startedAt).toLocaleDateString(
                            undefined,
                            { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" },
                          )}
                        </p>
                      </div>
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                        {attempt.score ?? 0}
                      </span>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

// ---------------------------------------------------------------- shared bits

function HeaderBar({
  email,
  onSignOut,
  roleBadge,
}: {
  email?: string;
  onSignOut: () => void;
  roleBadge?: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <header className="border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/dashboard" className="flex items-center gap-2.5">
          <img src={logo} alt="QuizHall" className="size-8 rounded-lg" />
          <span className="text-[17px] font-bold tracking-tight">QuizHall</span>
        </Link>
        <div className="flex items-center gap-2">
          {roleBadge}
          <LanguageSwitcher compact />
          <ThemeToggle />
          <Button variant="ghost" onClick={onSignOut} className="gap-2">
            {email ?? t.account}
          </Button>
        </div>
      </div>
    </header>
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
