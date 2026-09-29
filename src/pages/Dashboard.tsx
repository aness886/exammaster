import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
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
import logo from "@/assets/logo.svg";
import {
  BookOpen,
  FileText,
  History,
  Plus,
  Timer,
  TrendingUp,
  Trash2,
  Target,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const exams = useQuery(api.exams.listMine);
  const attempts = useQuery(api.exams.listMyAttempts);
  const removeExam = useMutation(api.exams.remove);
  const navigate = useNavigate();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    await removeExam({ examId: deleteId as never });
    setDeleteId(null);
  };

  const stats = (() => {
    const done = attempts ?? [];
    if (done.length === 0) return null;
    const avg = Math.round(done.reduce((s, a) => s + (a.score ?? 0), 0) / done.length);
    const best = Math.max(...done.map((a) => a.score ?? 0));
    return { count: done.length, avg, best };
  })();

  return (
    <div className="min-h-screen bg-background">
      {/* Header bar */}
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <img src={logo} alt="QuizHall" className="size-8 rounded-lg" />
            <span className="text-[17px] font-bold tracking-tight">QuizHall</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button asChild className="gap-2">
              <Link to="/create">
                <Plus className="size-4" />
                New exam
              </Link>
            </Button>
            <Button variant="ghost" onClick={handleSignOut} className="gap-2">
              {user?.email ?? "Account"}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight">
            Welcome{user?.name ? `, ${user.name}` : ""} 👋
          </h1>
          <p className="text-muted-foreground">
            Your question bank and practice history, all in one place.
          </p>
        </div>

        {/* Stats */}
        {stats && (
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              { icon: History, label: "Attempts completed", value: stats.count },
              { icon: TrendingUp, label: "Average score", value: `${stats.avg}%` },
              { icon: Target, label: "Best score", value: `${stats.best}%` },
            ].map((s) => (
              <Card key={s.label} className="border-border/70 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <CardContent className="flex items-center gap-4 pt-0">
                  <div className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <s.icon className="size-5" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold leading-tight">{s.value}</p>
                    <p className="text-sm text-muted-foreground">{s.label}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <div className="mt-10 grid gap-8 lg:grid-cols-5">
          {/* Exam bank */}
          <section className="lg:col-span-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight">Your exam bank</h2>
              <Button asChild variant="outline" size="sm" className="gap-2">
                <Link to="/create">
                  <Plus className="size-4" />
                  Add
                </Link>
              </Button>
            </div>

            <div className="mt-4 space-y-3">
              {exams === undefined && (
                <p className="py-10 text-center text-sm text-muted-foreground">Loading exams…</p>
              )}
              {exams && exams.length === 0 && (
                <Card className="border-dashed border-border bg-card/50 shadow-none">
                  <CardContent className="flex flex-col items-center py-12 text-center">
                    <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <BookOpen className="size-6" />
                    </div>
                    <h3 className="mt-4 font-semibold">No exams yet</h3>
                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                      Upload your first MCQ set — paste a past paper or import a
                      file, then sit it against the clock.
                    </p>
                    <Button asChild className="mt-5 gap-2">
                      <Link to="/create">
                        <Plus className="size-4" />
                        Create your first exam
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              )}
              {exams?.map((exam) => (
                <Card
                  key={exam._id}
                  className="group border-border/70 py-0 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_-12px_rgba(16,24,40,0.15)]"
                >
                  <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Link to={`/exam/${exam._id}`} className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-semibold group-hover:text-primary">
                          {exam.title}
                        </h3>
                        {exam.subject && (
                          <Badge variant="secondary" className="shrink-0">
                            {exam.subject}
                          </Badge>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <FileText className="size-3.5" />
                          {exam.questionCount} questions
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Timer className="size-3.5" />
                          {exam.durationMinutes} min
                        </span>
                      </div>
                    </Link>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button asChild size="sm" variant="outline" className="gap-2">
                        <Link to={`/exam/${exam._id}`}>Details</Link>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeleteId(exam._id)}
                        aria-label={`Delete ${exam.title}`}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          {/* Recent attempts */}
          <section className="lg:col-span-2">
            <h2 className="text-lg font-semibold tracking-tight">Recent attempts</h2>
            <div className="mt-4 space-y-3">
              {attempts === undefined && (
                <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
              )}
              {attempts && attempts.length === 0 && (
                <Card className="border-border/70 bg-card/50 shadow-none">
                  <CardContent className="py-8 text-center text-sm text-muted-foreground">
                    Sit an exam and your results will show up here.
                  </CardContent>
                </Card>
              )}
              {attempts?.map((attempt) => (
                <Link key={attempt._id} to={`/result/${attempt._id}`}>
                  <Card className="border-border/70 py-0 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_-12px_rgba(16,24,40,0.15)]">
                    <CardContent className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">
                          Score{" "}
                          <span className="text-primary">{attempt.score ?? 0}%</span>
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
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

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this exam?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the exam, its questions, and all attempts.
              This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Delete exam
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
