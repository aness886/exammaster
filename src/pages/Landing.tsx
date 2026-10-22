import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  ArrowRight,
  Bookmark,
  Check,
  CheckCheck,
  CheckCircle2,
  CircleX,
  ClipboardCheck,
  Compass,
  CreditCard,
  History,
  Library,
  Mail,
  MessageCircle,
  Phone,
  RotateCcw,
  Sparkles,
  Timer,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";

import { useAuth } from "@/hooks/use-auth";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { useI18n, interpolate } from "@/i18n/i18n";
import { Brand } from "@/components/Brand";
import { FeedbackTab } from "@/components/FeedbackTab";
import { NavDrawer } from "@/components/NavDrawer";
import { EASE, fadeUp, stagger, viewport } from "@/lib/motion";
import { Reveal } from "@/components/Reveal";
import { CountUp } from "@/components/CountUp";

/* Small IntersectionObserver fallback for @starting-style (Safari < 17.5) */
function EntranceObserver() {
  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const els = document.querySelectorAll<HTMLElement>(".fade-up-start");
    if (!els.length) return;

    const supportsStartingStyle = CSS.supports("selector(:starting-style)");
    if (supportsStartingStyle) return; // native @starting-style works, no JS needed

    // Mark elements for JS fallback
    els.forEach((el) => el.classList.add("js-fallback"));

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.1 }
    );

    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}

const DEMO_CORRECT = 1; // B

/**
 * Interactive MCQ preview: a clearly labelled demo question with selectable
 * options, submit, an animated correction (correct answer + explanation) and
 * retry. Keyboard-operable native buttons.
 */
function McqDemo() {
  const { t } = useI18n();
  const [pick, setPick] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const options = [t.demoOptA, t.demoOptB, t.demoOptC, t.demoOptD];
  const letters = ["A", "B", "C", "D"];

  const retry = () => {
    setPick(null);
    setSubmitted(false);
  };

  return (
    <div className="surface-premium rounded-[var(--radius-lg)] p-6 sm:p-8">
      <span className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
        {t.demoBadge}
      </span>
      <p className="mt-4 font-display text-lg font-semibold leading-snug sm:text-xl">{t.demoStem}</p>

      <div role="radiogroup" aria-label={t.demoStem} className="mt-5 grid gap-3">
        {options.map((opt, i) => {
          const isPick = pick === i;
          const isCorrect = i === DEMO_CORRECT;
          const showCorrect = submitted && isCorrect;
          const showWrong = submitted && isPick && !isCorrect;
          return (
            <button
              key={opt}
              type="button"
              role="radio"
              aria-checked={isPick}
              disabled={submitted}
              onClick={() => setPick(i)}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-[background-color,border-color,box-shadow] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default ${
                showCorrect
                  ? "border-emerald-500/60 bg-emerald-500/10 shadow-[var(--shadow-soft)]"
                  : showWrong
                    ? "border-destructive/60 bg-destructive/10"
                    : isPick
                      ? "is-selected"
                      : "border-foreground/15 hover:border-primary/50 hover:bg-primary/[0.04]"
              } ${submitted && !showCorrect && !showWrong ? "opacity-60" : ""}`}
            >
              <span
                aria-hidden
                className={`grid size-7 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold ${
                  showCorrect || (isPick && !submitted)
                    ? "bg-[image:var(--gradient-primary)] text-white"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {letters[i]}
              </span>
              <span className="flex-1">{opt}</span>
              {showCorrect && <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />}
              {showWrong && <CircleX className="size-5 shrink-0 text-destructive" />}
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        {!submitted ? (
          <Button disabled={pick === null} onClick={() => setSubmitted(true)}>
            {t.demoSubmit}
            <ArrowRight className="rtl:-scale-x-100" />
          </Button>
        ) : (
          <Button variant="outline" onClick={retry}>
            <RotateCcw />
            {t.demoRetry}
          </Button>
        )}
      </div>

      <AnimatePresence>
        {submitted && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className={`mt-5 rounded-xl border p-4 ${
              pick === DEMO_CORRECT
                ? "border-emerald-500/40 bg-emerald-500/[0.07]"
                : "border-destructive/40 bg-destructive/[0.06]"
            }`}
          >
            <p className="flex items-center gap-2 text-sm font-bold">
              {pick === DEMO_CORRECT ? (
                <>
                  <CheckCircle2 className="size-5 text-emerald-600" />
                  {t.demoCorrect}
                </>
              ) : (
                <>
                  <CircleX className="size-5 text-destructive" />
                  {t.demoMiss}
                </>
              )}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t.demoExplanation}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Infinite ruled ticker of exam meta. Pauses on hover/focus. */
function Ticker({ items }: { items: { label: string; value: string }[] }) {
  const repeated = [0, 1].map((copy) => (
    <span key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1}>
      {items.map((item, i) => (
        <span key={i} className="flex shrink-0 items-center gap-3 px-5">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{item.label}</span>
          <span className="font-display text-sm font-bold tabular-nums">{item.value}</span>
          <span aria-hidden className="size-1 rounded-full bg-[image:var(--gradient-primary)]" />
        </span>
      ))}
    </span>
  ));

  return (
    <div className="marquee overflow-hidden border-y border-foreground/10 bg-card/50 py-3">
      <div className="marquee-track flex w-max">{repeated}</div>
    </div>
  );
}

/**
 * Landing, set as a premium SaaS hero: gradient headline, glass header,
 * soft-shadow cards, interactive MCQ preview, gradient CTA panel. Fraunces
 * display type + indigo/violet accents throughout.
 */
export default function Landing() {
  const { isAuthenticated } = useAuth();
  const { t } = useI18n();
  const tiers = useQuery(api.payments.getPricingTiers);
  const price = String(tiers?.yearPrice ?? 350);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const features = [
    { icon: Library, title: t.featureBankTitle, body: t.featureBankBody },
    { icon: Timer, title: t.featureTimerTitle, body: t.featureTimerBody },
    { icon: Compass, title: t.featureNavTitle, body: t.featureNavBody },
    { icon: CheckCheck, title: t.featureGradeTitle, body: t.featureGradeBody },
    { icon: History, title: t.featureHistoryTitle, body: t.featureHistoryBody },
    { icon: Sparkles, title: t.featureExplainTitle, body: t.featureExplainBody },
    { icon: Bookmark, title: t.featureBookmarkTitle, body: t.featureBookmarkBody },
    { icon: TrendingUp, title: t.featureWeakTitle, body: t.featureWeakBody },
  ];

  const stats = [
    { label: t.tickerLanguages, value: "FR · AR · EN" },
    { label: t.tickerPass, value: interpolate(t.priceDzd, { n: price }) },
    { label: t.tickerTiming, value: t.tickerTimingValue },
  ];

  const steps = [
    { icon: UserPlus, title: t.howStep1Title, body: t.howStep1Body },
    { icon: CreditCard, title: t.howStep2Title, body: interpolate(t.howStep2Body, { n: price }) },
    { icon: ClipboardCheck, title: t.howStep3Title, body: t.howStep3Body },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-background text-foreground overflow-x-hidden">
        {/* Static gradient glows — Vercel-style, no animation */}
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
          <div className="glow-blob glow-blob-violet w-[60rem] h-[60rem] -top-32 -right-32 opacity-6" />
          <div className="glow-blob glow-blob-blue w-[48rem] h-[48rem] -bottom-24 -left-24 opacity-4" />
        </div>
        <EntranceObserver />
        <a className="skip-link" href="#main">
          {t.skipToContent}
        </a>

        <header
          className="sticky top-0 z-40 border-b border-border bg-background -xl transition-[box-shadow] duration-100"
        >
          <div className="flex h-14 w-full items-center justify-between gap-3 px-6">
            <div className="flex min-w-0 items-center gap-2">
              <NavDrawer />
              <Brand />
            </div>
            <nav className="hidden items-center gap-8 text-sm font-medium text-muted-foreground md:flex">
              <a className="transition-colors duration-100 hover:text-foreground" href="/dashboard">
                {t.navPractice}
              </a>
              <a className="transition-colors duration-100 hover:text-foreground" href="#features">
                {t.landingFeatures}
              </a>
              <a className="transition-colors duration-100 hover:text-foreground" href="#how">
                {t.landingHowNav}
              </a>
            </nav>
            <div className="flex items-center gap-2">
              <span className="hidden sm:flex sm:items-center sm:gap-1">
                <LanguageSwitcher compact />
            <ThemeSwitch />
                              </span>
              {isAuthenticated ? (
                <Button asChild size="sm" variant="ghost">
                  <a href="/dashboard">{t.goToDashboard}</a>
                </Button>
              ) : (
                <>
                  <Button asChild size="sm" variant="ghost" className="hidden sm:inline-flex">
                    <a href="/auth">{t.signIn}</a>
                  </Button>
                  <Button asChild size="sm">
                    <a href="/auth">
                      {t.getStarted}
                      <ArrowRight className="rtl:-scale-x-100" />
                    </a>
                  </Button>
                </>
              )}
            </div>
          </div>
        </header>

        <main id="main">
          {/* ---- hero - Vercel Exact ---- */}
          <section className="relative flex flex-col items-center justify-center px-4 pt-24 pb-20 sm:pt-28 sm:pb-24 lg:pt-36 lg:pb-28">
            <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
              <div className="glow-blob glow-blob-violet absolute -top-40 -right-40 h-[500px] w-[500px] opacity-6" />
              <div className="glow-blob glow-blob-blue absolute -bottom-32 -left-32 h-[400px] w-[400px] opacity-5" />
            </div>

            <div className="w-full text-center">
              <span className="fade-up-start inline-flex items-center rounded-full border border-border bg-secondary px-4 py-1.5 text-xs font-medium text-muted-foreground">
                {t.landingBadge}
              </span>

              <h1 className="fade-up-start mt-7 text-balance font-bold leading-[1.02] tracking-[-0.04em] text-mega text-foreground sm:text-[clamp(2.5rem,8vw,4.5rem)]">
                {t.landingHeroTitle1}{" "}
                <span className="bg-gradient-to-b from-[#3F3F46] to-[#71717A] dark:from-white dark:to-[#A1A1AA] bg-clip-text text-transparent">
                  {t.landingHeroTitle2}
                </span>
              </h1>

              <p className="fade-up-start mt-5 max-w-xl mx-auto text-base text-muted-foreground sm:text-lg leading-relaxed">
                {t.landingHeroBody}
              </p>

              <div className="fade-up-start mt-8 flex flex-wrap items-center justify-center gap-3">
                <Button asChild size="lg" variant="premium" className="h-11 rounded-md px-8 text-sm font-medium">
                  <a href="/dashboard">
                    {t.heroPrimary}
                    <ArrowRight className="ml-2 rtl:-scale-x-100" />
                  </a>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-11 rounded-md px-8 text-sm font-medium border-border text-foreground hover:bg-secondary hover:border-border">
                  <a href="/dashboard">{t.heroSecondary}</a>
                </Button>
              </div>

              <ul className="fade-up-start mt-10 grid gap-3 border-t border-border pt-7 sm:grid-cols-3 text-sm text-muted-foreground">
                {[t.heroBullet1, t.heroBullet2, t.heroBullet3].map((label) => (
                  <li key={label} className="flex items-center gap-2 justify-center">
                    <Check className="size-4 shrink-0 text-muted-foreground" />
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* ---- interactive MCQ preview ---- */}
          <section className="w-full px-4 py-14 sm:px-6">
            <Reveal>
              <McqDemo />
            </Reveal>
          </section>

          {/* ---- ticker ---- */}
          <Ticker items={stats} />

          {/* ---- stats ---- */}
          <section className="w-full px-4 py-12 sm:px-6">
            <RevealGroupRow stats={stats} />
          </section>

          {/* ---- features ---- */}
          <section id="features" className="w-full scroll-mt-20 px-4 py-14 sm:px-6">
            <Reveal>
              <h2 className="text-poster font-semibold tracking-[-0.03em]">{t.landingFeaturesTitle}</h2>
              <p className="mt-3 max-w-xl text-pretty text-sm text-muted-foreground sm:text-base">{t.landingFeaturesBody}</p>
            </Reveal>

            <motion.ol
              className="mt-10 grid gap-3 sm:grid-cols-2"
              initial="hidden"
              whileInView="show"
              viewport={viewport}
              variants={stagger}
            >
              {features.map((f, i) => (
                <motion.li
                  key={f.title}
                  variants={fadeUp}
                  className="group relative overflow-hidden rounded-[var(--radius)] border border-border bg-card p-5 transition-all duration-120 hover:border-border"
                >
                  <div className="relative flex items-start gap-3.5">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary text-muted-foreground transition-colors group-hover:border-border group-hover:text-foreground">
                      <f.icon className="size-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold tracking-tight text-foreground">{f.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{f.body}</p>
                    </div>
                  </div>
                </motion.li>
              ))}
            </motion.ol>

            <Reveal className="mt-10">
              <div className="relative overflow-hidden rounded-[var(--radius)] border border-border bg-card">
                <div className="relative grid gap-8 p-8 text-foreground shadow-[var(--shadow-sm)] sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      <Sparkles className="size-3 text-muted-foreground" />
                      Premium
                    </span>
                    <h3 className="mt-4 text-title font-semibold tracking-tight">{t.landingPassCardTitle}</h3>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{interpolate(t.landingPassCardBody, { n: price })}</p>
                  </div>
                  <Button asChild size="lg" className="relative z-10 rounded-md bg-foreground px-7 text-base text-background shadow-[var(--shadow-md)] hover:bg-foreground/90 hover:shadow-[var(--shadow-lg)]">
                    <a href="/auth">
                      {t.landingGetPass}
                      <ArrowRight className="rtl:-scale-x-100" />
                    </a>
                  </Button>
                </div>
              </div>
            </Reveal>
          </section>

          {/* ---- how ---- */}
          <section id="how" className="border-y border-border bg-card/30">
            <div className="w-full scroll-mt-20 px-4 py-14 sm:px-6">
              <Reveal>
                <h2 className="text-poster font-semibold tracking-[-0.03em]">{t.howTitle}</h2>
                <p className="mt-3 max-w-xl text-pretty text-sm text-muted-foreground sm:text-base">{t.howBody}</p>
              </Reveal>

              <motion.ol
                className="mt-10 grid gap-8 sm:grid-cols-3 sm:gap-6"
                initial="hidden"
                whileInView="show"
                viewport={viewport}
                variants={stagger}
              >
                {steps.map((s, i) => (
                  <motion.li key={s.title} variants={fadeUp} className="group">
                    <span
                      aria-hidden
                      className="block font-display text-5xl font-bold leading-none text-primary/30 transition-colors duration-200 group-hover:text-primary/60"
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <s.icon className="mt-3 size-5 text-primary transition-colors duration-100 ease-smooth group-hover:text-primary/80 icon-bold" />
                    <h3 className="mt-2.5 text-base font-semibold tracking-tight">{s.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
                  </motion.li>
                ))}
              </motion.ol>
            </div>
          </section>

          {/* ---- cta ---- */}
          <section className="w-full px-4 pb-16 sm:px-6">
            <Reveal>
              <div className="relative overflow-hidden rounded-[var(--radius)] border border-border bg-card p-8 text-foreground sm:p-10 lg:grid-cols-[1.3fr_0.7fr] lg:items-center lg:gap-8">
                <div className="relative">
                  <h2 className="text-poster font-semibold tracking-[-0.03em]">{t.landingCtaTitle}</h2>
                  <p className="mt-3 max-w-lg text-pretty text-sm text-muted-foreground">{t.landingCtaBody}</p>
                </div>
                <div className="flex flex-wrap gap-3 lg:justify-end mt-6 lg:mt-0">
                  <Button
                    asChild
                    size="lg"
                    variant="premium"
                    className="rounded-md px-7 text-base"
                  >
                    <a href="/auth">
                      {t.landingCta}
                      <ArrowRight className="rtl:-scale-x-100" />
                    </a>
                  </Button>
                </div>
              </div>
            </Reveal>
          </section>
        </main>

        <footer className="border-t border-border py-6">
          <div className="flex w-full flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
            <div>
              <Brand size="sm" />
              <p className="mt-1.5 text-xs text-muted-foreground">{t.landingFooterTag}</p>
            </div>
            <div className="flex gap-2">
              <a
                aria-label="Email"
                className="grid size-8 place-items-center rounded-md border border-border transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                href="mailto:anessme6@gmail.com"
              >
                <Mail className="size-3.5" />
              </a>
              <a
                aria-label="Phone"
                className="grid size-8 place-items-center rounded-md border border-border transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                href="tel:+213798798022"
              >
                <Phone className="size-3.5 rtl:-scale-x-100" />
              </a>
              <a
                aria-label="WhatsApp"
                className="grid size-8 place-items-center rounded-md border border-border transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                href="https://wa.me/213798798022"
                rel="noreferrer"
                target="_blank"
              >
                <MessageCircle className="size-3.5" />
              </a>
            </div>
          </div>
        </footer>

        <FeedbackTab />
      </div>
    </MotionConfig>
  );
}

/** Ruled stat row, kept as its own component so the map stays readable. */
function RevealGroupRow({ stats }: { stats: { label: string; value: string }[] }) {
  return (
    <motion.dl
      className="grid gap-4 sm:grid-cols-3"
      initial="hidden"
      whileInView="show"
      viewport={viewport}
      variants={stagger}
    >
      {stats.map((s) => (
        <motion.div key={s.label} variants={fadeUp} className="surface-premium px-6 py-7">
          <dt className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
            {s.label}
          </dt>
          <dd className="mt-2 font-display text-4xl font-bold leading-none tabular-nums">
            <CountUp value={s.value} />
          </dd>
        </motion.div>
      ))}
    </motion.dl>
  );
}

