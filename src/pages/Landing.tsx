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
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n } from "@/i18n/i18n";
import logo from "@/assets/logo.svg";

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
  const { t } = useI18n();

  const features = [
    { icon: FileUp, title: t.featureBankTitle, body: t.featureBankBody },
    { icon: Clock, title: t.featureTimerTitle, body: t.featureTimerBody },
    { icon: ListChecks, title: t.featureNavTitle, body: t.featureNavBody },
    { icon: Target, title: t.featureGradeTitle, body: t.featureGradeBody },
    { icon: TrendingUp, title: t.featureHistoryTitle, body: t.featureHistoryBody },
  ];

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
              {t.landingFeatures}
            </a>
            <a href="#how" className="transition-colors hover:text-foreground">
              {t.landingHowNav}
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            <ThemeToggle />
            {!isLoading && isAuthenticated ? (
              <Button asChild>
                <a href="/dashboard">
                  {t.goToDashboard}
                  <ArrowRight className="size-4" />
                </a>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" className="hidden sm:inline-flex">
                  <a href="/auth">{t.signIn}</a>
                </Button>
                <Button asChild>
                  <a href="/auth">{t.getStarted}</a>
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
              {t.landingBadge}
            </Badge>
          </motion.div>

          <motion.h1
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={1}
            className="mt-6 max-w-3xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl"
          >
            {t.landingHeroTitle1}{" "}
            <span className="bg-gradient-to-r from-primary to-chart-2 bg-clip-text text-transparent">
              {t.landingHeroTitle2}
            </span>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={2}
            className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg"
          >
            {t.landingHeroBody}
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
                {t.landingCta}
                <ArrowRight className="size-4" />
              </a>
            </Button>
            <Button size="lg" variant="outline" asChild className="h-12 px-7 text-[15px]">
              <a href="#how">{t.landingHow}</a>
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
                  <span className="text-sm font-semibold">{t.mockExamTitle}</span>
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
              {t.landingFeaturesTitle}
            </h2>
            <p className="mt-3 text-muted-foreground">{t.landingFeaturesBody}</p>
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
                <h3 className="text-lg font-bold">{t.landingPassCardTitle}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-primary-foreground/80">
                  {t.landingPassCardBody}
                </p>
              </div>
              <Button asChild variant="secondary" className="mt-5 w-fit bg-white/15 text-primary-foreground hover:bg-white/25">
                <a href="/auth">
                  {t.landingGetPass}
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
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.howTitle}</h2>
            <p className="mt-3 text-muted-foreground">{t.howBody}</p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { step: "1", title: t.howStep1Title, body: t.howStep1Body },
              { step: "2", title: t.howStep2Title, body: t.howStep2Body },
              { step: "3", title: t.howStep3Title, body: t.howStep3Body },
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
            {t.landingCtaTitle}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-primary-foreground/80">
            {t.landingCtaBody}
          </p>
          <Button asChild size="lg" variant="secondary" className="mt-8 h-12 bg-white px-8 text-[15px] text-primary hover:bg-white/90">
            <a href="/auth">
              {t.landingCta}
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
          <p>{t.landingFooterTag}</p>
        </div>
      </footer>
    </div>
  );
}
