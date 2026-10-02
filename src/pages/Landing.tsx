import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  FileUp,
  GraduationCap,
  Infinity,
  ListChecks,
  Mail,
  MessageCircle,
  Phone,
  Quote,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Timer,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n } from "@/i18n/i18n";
import { Brand } from "@/components/Brand";
import { AmbientBackdrop, StatTile } from "@/components/AppShell";
import { AnswerSheetArt } from "@/components/Illustrations";
import { FeedbackTab } from "@/components/FeedbackTab";
import { NavDrawer } from "@/components/NavDrawer";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, delay: i * 0.07, ease: [0.21, 0.47, 0.32, 0.98] as const },
  }),
};

const featureTones = [
  "from-primary/18 to-primary/5 text-primary",
  "from-chart-3/22 to-chart-3/5 text-chart-3",
  "from-chart-2/20 to-chart-2/5 text-chart-2",
  "from-chart-4/20 to-chart-4/5 text-chart-4",
  "from-chart-5/20 to-chart-5/5 text-chart-5",
];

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
    <div className="relative min-h-screen bg-background text-foreground">
      <AmbientBackdrop />

      <div className="relative z-10">
      {/* ---------------------------------------------------------------- nav */}
      <header className="sticky top-0 z-40 border-b border-border/50 glass">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
            <NavDrawer />
            <Brand className="min-w-0" />
          </div>
          <nav className="hidden min-w-0 shrink items-center gap-1 text-sm font-medium text-muted-foreground md:flex">
            <a
              href="#features"
              className="rounded-lg px-3 py-2 transition-colors hover:bg-accent/60 hover:text-foreground"
            >
              {t.landingFeatures}
            </a>
            <a
              href="#how"
              className="rounded-lg px-3 py-2 transition-colors hover:bg-accent/60 hover:text-foreground"
            >
              {t.landingHowNav}
            </a>
          </nav>
          <div className="flex min-w-0 shrink items-center gap-1 sm:gap-1.5">
            <LanguageSwitcher compact />
            <ThemeToggle />
            {!isLoading && isAuthenticated ? (
              <Button asChild size="sm" className="ms-1 gap-1.5">
                <a href="/dashboard" aria-label={t.goToDashboard}>
                  {/* Label only fits from sm up; below that the arrow carries it. */}
                  <span className="hidden sm:inline">{t.goToDashboard}</span>
                  <ArrowRight className="size-4 shrink-0 rtl:-scale-x-100" />
                </a>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                  <a href="/auth">{t.signIn}</a>
                </Button>
                <Button asChild size="sm" className="ms-1 gap-1.5">
                  <a href="/auth" aria-label={t.getStarted}>
                    <span className="hidden sm:inline">{t.getStarted}</span>
                    <ArrowRight className="size-4 shrink-0 rtl:-scale-x-100" />
                  </a>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* --------------------------------------------------------------- hero */}
      <section className="relative overflow-hidden">
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8">
          <div className="text-center lg:text-start">
            <motion.div variants={fadeUp} initial="hidden" animate="show" custom={0}>
              <Badge
                variant="outline"
                className="gap-1.5 border-primary/25 bg-primary/5 px-3 py-1.5 text-primary"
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
              className="mt-6 text-balance text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl"
            >
              {t.landingHeroTitle1}{" "}
              <span className="grad-text animate-shimmer">{t.landingHeroTitle2}</span>
            </motion.h1>

            <motion.p
              variants={fadeUp}
              initial="hidden"
              animate="show"
              custom={2}
              className="mt-5 text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg"
            >
              {t.landingHeroBody}
            </motion.p>

            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="show"
              custom={3}
              className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row lg:justify-start"
            >
              <Button size="lg" asChild className="h-12 gap-2 px-7 text-[15px] glow-primary">
                <a href="/auth">
                  {t.landingCta}
                  <ArrowRight className="size-4 rtl:-scale-x-100" />
                </a>
              </Button>
              <Button size="lg" variant="outline" asChild className="h-12 gap-2 px-7 text-[15px]">
                <a href="#how">
                  {t.landingHow}
                  <ArrowRight className="size-4 rtl:-scale-x-100" />
                </a>
              </Button>
            </motion.div>

            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="show"
              custom={4}
              className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground lg:justify-start"
            >
              {[
                { icon: ShieldCheck, label: t.featureOneTime },
                { icon: Zap, label: t.featureTrackProgress },
                { icon: Star, label: t.featureRealTiming },
              ].map(({ icon: Icon, label }) => (
                <span key={label} className="flex items-center gap-1.5">
                  <Icon className="size-3.5 text-primary" />
                  {label}
                </span>
              ))}
            </motion.div>
          </div>

          {/* Illustration + floating stat cards */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2, ease: [0.21, 0.47, 0.32, 0.98] }}
            className="relative mx-auto w-full max-w-sm lg:max-w-none"
          >
            <div
              aria-hidden
              className="blob animate-pulse-ring -inset-10 start-1/2 size-72 -translate-x-1/2 bg-primary/30 rtl:translate-x-1/2"
            />
            <AnswerSheetArt className="relative w-full drop-shadow-2xl" />

            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.55, duration: 0.5 }}
              className="absolute -start-2 top-6 animate-float"
            >
              <div className="card-soft flex items-center gap-2.5 px-3.5 py-2.5">
                <span className="flex size-8 items-center justify-center rounded-xl bg-chart-2/15 text-chart-2">
                  <Check className="size-4" />
                </span>
                <div className="leading-tight">
                  <p className="text-sm font-bold">12/12</p>
                  <p className="text-[11px] text-muted-foreground">{t.answerReview}</p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.7, duration: 0.5 }}
              className="absolute -end-2 bottom-10 animate-float"
              style={{ animationDelay: "1.4s" }}
            >
              <div className="card-soft flex items-center gap-2.5 px-3.5 py-2.5">
                <span className="flex size-8 items-center justify-center rounded-xl bg-chart-3/20 text-chart-3">
                  <Clock className="size-4" />
                </span>
                <div className="leading-tight">
                  <p className="font-mono text-sm font-bold tabular-nums">00:12:47</p>
                  <p className="text-[11px] text-muted-foreground">{t.timeLeftLabel}</p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ------------------------------------------------------------- ticker */}
      <section className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              icon: GraduationCap,
              label: t.tickerQuestions,
              value: "300+",
              tone: "primary" as const,
            },
            { icon: ShieldCheck, label: t.tickerPass, value: "350 DZD", tone: "amber" as const },
            { icon: Infinity, label: t.tickerAttempts, value: "∞", tone: "green" as const },
          ].map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.45, delay: i * 0.07 }}
            >
              <StatTile icon={<s.icon className="size-5" />} label={s.label} value={s.value} tone={s.tone} />
            </motion.div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ features */}
      <section id="features" className="relative py-20 sm:py-24">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="outline" className="border-primary/25 bg-primary/5 text-primary">
              {t.landingFeatures}
            </Badge>
            <h2 className="mt-4 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.landingFeaturesTitle}
            </h2>
            <p className="mt-3 text-pretty text-muted-foreground">{t.landingFeaturesBody}</p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.45, delay: i * 0.06 }}
                className="card-lift group relative overflow-hidden p-6"
              >
                <div
                  aria-hidden
                  className="pointer-events-none absolute -end-10 -top-10 size-32 rounded-full bg-primary/10 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
                />
                <div
                  className={`relative flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br ${featureTones[i % featureTones.length]} ring-1 ring-inset ring-foreground/10`}
                >
                  <f.icon className="hover-zoom-icon size-5" />
                </div>
                <h3 className="relative mt-4 text-base font-bold">{f.title}</h3>
                <p className="relative mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </motion.div>
            ))}

            {/* Pass card fills the grid and carries the primary CTA */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.45, delay: 5 * 0.06 }}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl p-6 text-white shadow-[0_20px_50px_-25px_rgba(16,24,40,0.6)]"
            >
              <div aria-hidden className="grad-bg absolute inset-0 opacity-95" />
              <div
                aria-hidden
                className="absolute inset-0 bg-[radial-gradient(circle_at_80%_0%,rgba(255,255,255,0.28),transparent_55%)]"
              />
              <div className="relative">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold">
                  <Sparkles className="size-3.5" />
                  350 DZD
                </span>
                <h3 className="mt-4 text-lg font-extrabold">{t.landingPassCardTitle}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-white/85">{t.landingPassCardBody}</p>
              </div>
              <Button
                asChild
                variant="secondary"
                className="relative mt-6 w-fit gap-2 bg-white text-[#0b2b33] hover:bg-white/90"
              >
                <a href="/auth">
                  {t.landingGetPass}
                  <ArrowRight className="size-4 rtl:-scale-x-100" />
                </a>
              </Button>
            </motion.div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- how it works */}
      <section id="how" className="relative py-20 sm:py-24">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="outline" className="border-chart-4/30 bg-chart-4/10 text-chart-4">
              {t.howTitle}
            </Badge>
            <h2 className="mt-4 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.howBody}
            </h2>
          </div>

          <div className="relative mt-14 grid gap-5 md:grid-cols-3">
            <div
              aria-hidden
              className="absolute inset-x-[16%] top-7 hidden h-px bg-gradient-to-r from-transparent via-primary/35 to-transparent md:block"
            />
            {[
              { step: "1", icon: BookOpen, title: t.howStep1Title, body: t.howStep1Body },
              { step: "2", icon: Timer, title: t.howStep2Title, body: t.howStep2Body },
              { step: "3", icon: Trophy, title: t.howStep3Title, body: t.howStep3Body },
            ].map((s, i) => (
              <motion.div
                key={s.step}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className="card-lift relative p-6 text-center"
              >
                <span className="relative mx-auto flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-chart-4 text-white shadow-[0_12px_30px_-14px_rgba(16,24,40,0.7)]">
                  <s.icon className="size-6" />
                  <span className="absolute -end-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full bg-background text-[11px] font-extrabold text-primary ring-1 ring-primary/30">
                    {s.step}
                  </span>
                </span>
                <h3 className="mt-4 font-bold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- testimonials */}
      <section className="relative py-20 sm:py-24">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="outline" className="border-chart-4/30 bg-chart-4/10 text-chart-4">
              <Star className="size-3.5" />
              {t.testimonialsTitle}
            </Badge>
            <h2 className="mt-4 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.testimonialsBody}
            </h2>
          </div>

          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {[
              { quote: t.testimonial1Quote, name: t.testimonial1Name, role: t.testimonial1Role },
              { quote: t.testimonial2Quote, name: t.testimonial2Name, role: t.testimonial2Role },
              { quote: t.testimonial3Quote, name: t.testimonial3Name, role: t.testimonial3Role },
            ].map((item, i) => (
              <motion.figure
                key={item.name}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.5, delay: i * 0.09 }}
                className="card-lift flex flex-col p-6"
              >
                <Quote className="size-7 shrink-0 text-primary/35 rtl:-scale-x-100" />
                <blockquote className="mt-3 flex-1 text-sm leading-relaxed text-foreground/85">
                  {item.quote}
                </blockquote>
                <figcaption className="mt-5 flex items-center gap-3 border-t border-border/60 pt-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-chart-4 text-sm font-extrabold text-white">
                    {item.name.charAt(0)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold">{item.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{item.role}</span>
                  </span>
                </figcaption>
              </motion.figure>
            ))}
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------- CTA */}
      <section className="px-4 pb-20 sm:px-6 sm:pb-24">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5 }}
          className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl px-6 py-16 text-center text-white sm:px-12"
        >
          <div aria-hidden className="grad-bg absolute inset-0" />
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(255,255,255,0.3),transparent_60%)]"
          />
          <div aria-hidden className="blob -top-20 start-1/2 size-72 -translate-x-1/2 bg-white/25 rtl:translate-x-1/2" />
          <div className="relative">
            <h2 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.landingCtaTitle}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-pretty text-white/85">{t.landingCtaBody}</p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button
                asChild
                size="lg"
                variant="secondary"
                className="h-12 gap-2 bg-white px-8 text-[15px] text-[#0b2b33] hover:bg-white/90"
              >
                <a href="/auth">
                  {t.landingCta}
                  <ArrowRight className="size-4 rtl:-scale-x-100" />
                </a>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 border-white/40 bg-white/10 px-8 text-[15px] text-white hover:bg-white/20"
              >
                <a href="#features">{t.landingFeatures}</a>
              </Button>
            </div>
          </div>
        </motion.div>
      </section>

      <footer className="border-t border-border/60 py-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <Brand size="sm" />
          <p>{t.landingFooterTag}</p>
          <div className="flex items-center gap-2">
            <a
              href="mailto:anessme6@gmail.com"
              aria-label="anessme6@gmail.com"
              className="flex size-9 items-center justify-center rounded-full border border-border/70 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
            >
              <Mail className="size-4" />
            </a>
            <a
              href="tel:+213798798022"
              aria-label="0798 79 80 22"
              className="flex size-9 items-center justify-center rounded-full border border-border/70 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
            >
              <Phone className="size-4 rtl:-scale-x-100" />
            </a>
            <a
              href="https://wa.me/213798798022"
              target="_blank"
              rel="noreferrer"
              aria-label="WhatsApp"
              className="flex size-9 items-center justify-center rounded-full border border-border/70 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
            >
              <MessageCircle className="size-4" />
            </a>
          </div>
        </div>
      </footer>
      </div>

      <FeedbackTab />
    </div>
  );
}
