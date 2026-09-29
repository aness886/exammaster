import { motion } from "framer-motion";
import {
  ArrowRight,
  Clock,
  FileUp,
  ListChecks,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";
import logo from "@/assets/logo.svg";

const features = [
  {
    icon: FileUp,
    title: "Upload your own MCQs",
    body: "Paste questions or import a file. QuizHall parses prompts, options, and answer keys into a clean question bank.",
  },
  {
    icon: Clock,
    title: "True exam timing",
    body: "Every attempt runs on a countdown that auto-submits when time is up — exactly like the real thing.",
  },
  {
    icon: ListChecks,
    title: "Question navigator",
    body: "Jump between questions, mark ones to revisit, and track answered vs. unanswered at a glance.",
  },
  {
    icon: Target,
    title: "Instant grading",
    body: "Scores land the second you submit, with a per-question breakdown of what you got right and wrong.",
  },
  {
    icon: TrendingUp,
    title: "Attempt history",
    body: "Revisit every past attempt and review the answer key with explanations for missed questions.",
  },
];

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: i * 0.08, ease: [0.21, 0.47, 0.32, 0.98] as const },
  }),
};

export default function Landing() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <a href="/" className="flex items-center gap-2.5">
            <img src={logo} alt="QuizHall" className="size-8 rounded-lg" />
            <span className="text-[17px] font-bold tracking-tight">QuizHall</span>
          </a>
          <nav className="hidden items-center gap-8 text-sm font-medium text-muted-foreground md:flex">
            <a href="#features" className="transition-colors hover:text-foreground">
              Features
            </a>
            <a href="#how" className="transition-colors hover:text-foreground">
              How it works
            </a>
          </nav>
          <div className="flex items-center gap-2">
            {!isLoading && isAuthenticated ? (
              <Button asChild>
                <a href="/dashboard">
                  Go to dashboard
                  <ArrowRight className="size-4" />
                </a>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" className="hidden sm:inline-flex">
                  <a href="/auth">Sign in</a>
                </Button>
                <Button asChild>
                  <a href="/auth">Get started</a>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="grid-bg relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/0 via-background/40 to-background" />
        <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center px-4 pb-20 pt-20 text-center sm:px-6 sm:pb-24 sm:pt-28">
          <motion.div variants={fadeUp} initial="hidden" animate="show" custom={0}>
            <Badge
              variant="outline"
              className="gap-1.5 border-primary/25 bg-primary/5 px-3 py-1 text-primary"
            >
              <Sparkles className="size-3.5" />
              Built for uni students
            </Badge>
          </motion.div>

          <motion.h1
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={1}
            className="mt-6 max-w-3xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl"
          >
            Practice your MCQs{" "}
            <span className="bg-gradient-to-r from-primary to-chart-2 bg-clip-text text-transparent">
              under real exam pressure
            </span>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={2}
            className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg"
          >
            Upload your multiple-choice questions, set the clock, and sit a timed
            simulation that mirrors the real exam — navigation, flagging,
            auto-submit and instant grading included.
          </motion.p>

          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={3}
            className="mt-8 flex flex-col items-center gap-3 sm:flex-row"
          >
            <Button size="lg" asChild className="h-12 px-7 text-[15px]">
              <a href="/auth">
                Start practicing free
                <ArrowRight className="size-4" />
              </a>
            </Button>
            <Button size="lg" variant="outline" asChild className="h-12 px-7 text-[15px]">
              <a href="#how">See how it works</a>
            </Button>
          </motion.div>

          {/* Exam card mock */}
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.35, ease: [0.21, 0.47, 0.32, 0.98] }}
            className="mt-16 w-full max-w-2xl"
          >
            <div className="card-soft overflow-hidden text-left">
              <div className="flex items-center justify-between border-b border-border/70 bg-muted/40 px-5 py-3">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-chart-3" />
                  <span className="text-sm font-semibold">Midterm Simulation · Cell Biology</span>
                </div>
                <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                  00:12:47
                </span>
              </div>
              <div className="space-y-4 px-5 py-5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-primary text-[11px] font-bold text-primary-foreground">
                    8
                  </span>
                  <p className="text-sm font-medium leading-relaxed">
                    Which organelle is primarily responsible for ATP synthesis in
                    eukaryotic cells?
                  </p>
                </div>
                <div className="ml-9 space-y-2">
                  {[
                    { label: "A", text: "Ribosome", correct: false },
                    { label: "B", text: "Mitochondrion", correct: true },
                    { label: "C", text: "Golgi apparatus", correct: false },
                    { label: "D", text: "Lysosome", correct: false },
                  ].map((opt) => (
                    <div
                      key={opt.label}
                      className={
                        opt.correct
                          ? "flex items-center gap-3 rounded-lg border border-chart-2/40 bg-chart-2/10 px-3.5 py-2.5"
                          : "flex items-center gap-3 rounded-lg border border-border/70 px-3.5 py-2.5"
                      }
                    >
                      <span
                        className={
                          opt.correct
                            ? "flex size-6 items-center justify-center rounded-md bg-chart-2 text-[11px] font-bold text-white"
                            : "flex size-6 items-center justify-center rounded-md bg-muted text-[11px] font-semibold text-muted-foreground"
                        }
                      >
                        {opt.label}
                      </span>
                      <span className="text-sm">{opt.text}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-border/70 px-5 py-3">
                <div className="flex gap-1.5">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <span
                      key={i}
                      className={
                        i === 7
                          ? "size-5 rounded-md bg-primary text-center text-[10px] font-bold leading-5 text-primary-foreground"
                          : i < 7
                            ? "size-5 rounded-md bg-primary/15 text-center text-[10px] font-semibold leading-5 text-primary"
                            : "size-5 rounded-md bg-muted text-center text-[10px] font-semibold leading-5 text-muted-foreground"
                      }
                    >
                      {i + 1}
                    </span>
                  ))}
                </div>
                <span className="text-xs text-muted-foreground">Question 8 of 12</span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-border/60 bg-card/50 py-20 sm:py-24">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Everything a timed MCQ drill needs
            </h2>
            <p className="mt-3 text-muted-foreground">
              Version one keeps it focused: your questions, a real clock, and
              honest grading. Nothing else in the way.
            </p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.45, delay: i * 0.06 }}
                className="card-soft group p-6 transition-shadow hover:shadow-[0_1px_2px_rgba(16,24,40,0.04),0_12px_32px_-12px_rgba(16,24,40,0.18)]"
              >
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <f.icon className="size-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </motion.div>
            ))}
            {/* Fill the 3x2 grid */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.45, delay: 5 * 0.06 }}
              className="card-soft flex flex-col justify-between bg-primary p-6 text-primary-foreground"
            >
              <div>
                <h3 className="text-lg font-bold">Ready for your first mock?</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-primary-foreground/80">
                  Create an account, upload one past paper, and sit it against the
                  clock tonight.
                </p>
              </div>
              <Button asChild variant="secondary" className="mt-5 w-fit bg-white/15 text-primary-foreground hover:bg-white/25">
                <a href="/auth">
                  Get started
                  <ArrowRight className="size-4" />
                </a>
              </Button>
            </motion.div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="py-20 sm:py-24">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How it works</h2>
            <p className="mt-3 text-muted-foreground">
              From question paper to graded attempt in under five minutes.
            </p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "1",
                title: "Upload your questions",
                body: "Paste an MCQ list or import a file. Answer keys are detected automatically.",
              },
              {
                step: "2",
                title: "Set the clock",
                body: "Choose how long the exam runs. Start when you're ready — the countdown won't pause.",
              },
              {
                step: "3",
                title: "Sit & review",
                body: "Answer, flag, and navigate like the real hall. Submit and get instant scoring with review.",
              },
            ].map((s, i) => (
              <motion.div
                key={s.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.45, delay: i * 0.08 }}
                className="relative rounded-xl border border-border/70 bg-card p-6"
              >
                <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                  {s.step}
                </span>
                <h3 className="mt-4 font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-20 sm:px-6 sm:pb-24">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-2xl bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Your next exam starts with practice
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-primary-foreground/80">
            QuizHall is free to use. Bring your own questions and rehearse the
            real thing before it counts.
          </p>
          <Button asChild size="lg" variant="secondary" className="mt-8 h-12 bg-white px-8 text-[15px] text-primary hover:bg-white/90">
            <a href="/auth">
              Create your free account
              <ArrowRight className="size-4" />
            </a>
          </Button>
        </div>
      </section>

      <footer className="border-t border-border/60 py-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <img src={logo} alt="QuizHall" className="size-5 rounded" />
            <span className="font-semibold text-foreground">QuizHall</span>
          </div>
          <p>Timed MCQ practice for university students.</p>
        </div>
      </footer>
    </div>
  );
}
