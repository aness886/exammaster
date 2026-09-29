import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import logo from "@/assets/logo.svg";
import { ArrowLeft, Clock, FileText, Play } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";

const LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

export default function ExamDetail() {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const data = useQuery(
    api.exams.getMine,
    examId ? { examId: examId as Id<"exams"> } : "skip",
  );

  const startExam = async () => {
    if (!examId) return;
    navigate(`/take/${examId}`);
  };

  if (data === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Loading exam…</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <h1 className="text-2xl font-bold">Exam not found</h1>
        <p className="text-sm text-muted-foreground">
          This exam doesn't exist or belongs to another account.
        </p>
        <Button asChild variant="outline">
          <Link to="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    );
  }

  const { exam, questions } = data;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <img src={logo} alt="QuizHall" className="size-8 rounded-lg" />
            <span className="text-[17px] font-bold tracking-tight">QuizHall</span>
          </Link>
          <Button asChild variant="outline" size="sm" className="gap-2">
            <Link to="/dashboard">
              <ArrowLeft className="size-4" />
              Dashboard
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-bold tracking-tight">{exam.title}</h1>
              {exam.subject && <Badge variant="secondary">{exam.subject}</Badge>}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <FileText className="size-4" />
                {exam.questionCount} multiple-choice questions
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="size-4" />
                {exam.durationMinutes} minute time limit
              </span>
            </div>
          </div>
          <Button size="lg" onClick={startExam} className="h-12 shrink-0 gap-2 px-7 text-[15px]">
            <Play className="size-4 fill-current" />
            Start exam
          </Button>
        </div>

        <Card className="mt-8 border-primary/20 bg-primary/5 py-0">
          <CardContent className="py-4 text-sm leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground">Exam rules. </span>
            The timer starts as soon as you begin and won't pause. You can move
            freely between questions and flag any you want to revisit. When time
            runs out, the exam auto-submits with whatever you've answered. Your
            progress is saved continuously, so an accidental refresh won't lose
            your work — but the clock keeps running.
          </CardContent>
        </Card>

        {/* Question overview */}
        <div className="mt-8 space-y-3">
          {questions.map((q, i) => (
            <Card key={q._id} className="border-border/70 py-0">
              <CardContent className="py-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-bold text-primary">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-relaxed">{q.prompt}</p>
                    <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                      {q.options.map((opt, oi) => (
                        <div key={oi} className="flex items-center gap-2 text-sm text-muted-foreground">
                          <span className="flex size-5 shrink-0 items-center justify-center rounded bg-muted text-[10px] font-semibold">
                            {LETTERS[oi]}
                          </span>
                          <span className="truncate">{opt}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Separator className="my-8" />
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Ready? The clock starts when you click the button.
          </p>
          <Button size="lg" onClick={startExam} className="gap-2">
            <Play className="size-4 fill-current" />
            Start {exam.durationMinutes}-minute exam
          </Button>
        </div>
      </main>
    </div>
  );
}
