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
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { HeroArt } from "@/components/Illustrations";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAuth } from "@/hooks/use-auth";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n } from "@/i18n/i18n";
import { Brand } from "@/components/Brand";
import { FeedbackTab } from "@/components/FeedbackTab";
import { NavDrawer } from "@/components/NavDrawer";
import { EASE, fadeUp, stagger, viewport } from "@/lib/motion";
import { Reveal } from "@/components/Reveal";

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
  const { isLoading: authLoading, isAuthenticated } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);

  // Signed-in visitors skip the marketing page and land on their dashboard.
  // The choice is remembered for the tab session so a refresh shows a loader
  // (never the landing) while the stored session restores.
  const [skipLanding] = useState(() => sessionStorage.getItem("qp-home") === "dash");
  useEffect(() => {
    if (authLoading) return;
    if (isAuthenticated) {
      sessionStorage.setItem("qp-home", "dash");
      navigate("/dashboard", { replace: true });
    } else {
      sessionStorage.removeItem("qp-home");
    }
  }, [authLoading, isAuthenticated, navigate]);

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
    { label: t.tickerLanguages, value: "FR · AR" },
    { label: t.tickerPass, value: "350 DZD" },
    { label: t.tickerTiming, value: t.tickerTimingValue },
  ];

  const steps = [
    { icon: UserPlus, title: t.howStep1Title, body: t.howStep1Body },
    { icon: CreditCard, title: t.howStep2Title, body: t.howStep2Body },
    { icon: ClipboardCheck, title: t.howStep3Title, body: t.howStep3Body },
  ];

  if ((authLoading && skipLanding) || (!authLoading && isAuthenticated)) {
    return <LoadingScreen label={t.loading} />;
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-background text-foreground">
        <EntranceObserver />
        <a className="skip-link" href="#main">
          {t.skipToContent}
        </a>

        <header
          className={`sticky top-0 z-40 glass border-b border-foreground/10 transition-shadow duration-300 ${scrolled ? "shadow-[var(--shadow-soft)]" : ""}`}
        >
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-1">
              <NavDrawer />
              <Brand />
            </div>
            <nav className="hidden items-center gap-7 text-sm font-semibold md:flex">
              <a className="transition-colors hover:text-primary" href="/dashboard">
                {t.navPractice}
              </a>
              <a className="transition-colors hover:text-primary" href="/concours">
                {t.navSimulations}
              </a>
              <a className="transition-colors hover:text-primary" href="#features">
                {t.landingFeatures}
              </a>
              <a className="transition-colors hover:text-primary" href="#how">
                {t.landingHowNav}
              </a>
            </nav>
            <div className="flex items-center gap-2">
              <span className="hidden sm:flex sm:items-center sm:gap-1">
                <LanguageSwitcher compact />
                <ThemeToggle />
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
          {/* ---- hero ---- */}
          <section className="relative mx-auto w-full max-w-6xl px-4 pb-14 pt-14 sm:px-6 sm:pt-20">
            <span
              aria-hidden
              className="hero-gradient pointer-events-none absolute -top-24 end-0 h-96 w-96 rounded-full opacity-20 blur-3xl"
            />
            <div className="relative grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
              <div>
                <span className="fade-up-start inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                  {t.landingBadge}
                </span>

                <h1 className="fade-up-start fade-up-delay-1 mt-6 text-balance font-semibold text-mega tracking-[-0.035em]">
                  {t.landingHeroTitle1}{" "}
                  <span className="text-gradient">{t.landingHeroTitle2}</span>
                </h1>
                <motion.span
                  aria-hidden
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={viewport}
                  transition={{ duration: 0.7, ease: EASE, delay: 0.5 }}
                  className="mt-6 block h-1.5 w-40 origin-left rounded-full bg-[image:var(--gradient-primary)] rtl:origin-right"
                />

                <p className="fade-up-start fade-up-delay-2 mt-6 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
                  {t.landingHeroBody}
                </p>

                <div className="fade-up-start fade-up-delay-3 mt-8 flex flex-wrap items-center gap-4">
                  <Button asChild size="lg" variant="premium">
                    <a href="/dashboard">
                      {t.heroPrimary}
                      <ArrowRight className="rtl:-scale-x-100" />
                    </a>
                  </Button>
                  <Button asChild size="lg" variant="secondary">
                    <a href="/concours">{t.heroSecondary}</a>
                  </Button>
                </div>

                <ul className="fade-up-start fade-up-delay-4 mt-9 grid gap-3 border-t border-foreground/10 pt-6 sm:grid-cols-3">
                  {[t.heroBullet1, t.heroBullet2, t.heroBullet3].map((label) => (
                    <li key={label} className="flex items-start gap-2 text-sm font-semibold">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>{label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="fade-up-start fade-up-delay-2">
                <HeroArt className="mx-auto w-full max-w-md" />
              </div>
            </div>
          </section>

          {/* ---- interactive MCQ preview ---- */}
          <section className="mx-auto w-full max-w-3xl px-4 py-14 sm:px-6">
            <Reveal>
              <McqDemo />
            </Reveal>
          </section>

          {/* ---- ticker ---- */}
          <Ticker items={stats} />

          {/* ---- stats ---- */}
          <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
            <RevealGroupRow stats={stats} />
          </section>

          {/* ---- features ---- */}
          <section id="features" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
            <Reveal>
              <h2 className="text-poster font-semibold tracking-[-0.03em]">{t.landingFeaturesTitle}</h2>
              <p className="mt-4 max-w-2xl text-pretty text-muted-foreground">{t.landingFeaturesBody}</p>
            </Reveal>

            <motion.ol
              className="mt-12 overflow-hidden rounded-[var(--radius-lg)] border border-foreground/10"
              initial="hidden"
              whileInView="show"
              viewport={viewport}
              variants={stagger}
            >
              {features.map((f, i) => (
                <motion.li
                  key={f.title}
                  variants={fadeUp}
                  className="group grid gap-4 border-b border-foreground/8 bg-card px-6 py-6 transition-colors last:border-0 hover:bg-accent/50 sm:grid-cols-[4.5rem_2.5rem_1fr] sm:items-baseline sm:gap-6"
                >
                  <span className="font-mono text-sm font-bold tabular-nums text-muted-foreground">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <f.icon className="hidden size-6 text-primary transition-transform duration-300 ease-out group-hover:-rotate-6 group-hover:scale-110 sm:block icon-bold" />
                  <div>
                    <h3 className="text-heading font-semibold tracking-tight">{f.title}</h3>
                    <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                  </div>
                </motion.li>
              ))}
            </motion.ol>

            <Reveal className="mt-10">
              <div className="relative overflow-hidden rounded-[var(--radius-lg)]">
                <div className="relative grid gap-6 bg-[image:var(--gradient-premium)] p-7 text-white shadow-[var(--shadow-lift)] lg:grid-cols-[1fr_auto] lg:items-center">
                  <div>
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">
                      350 DZD
                    </span>
                    <h3 className="mt-2 text-title font-semibold tracking-tight">{t.landingPassCardTitle}</h3>
                    <p className="mt-2 max-w-xl text-sm text-white/75">{t.landingPassCardBody}</p>
                  </div>
                  <Button asChild size="lg" className="bg-background text-foreground">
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
          <section id="how" className="border-y border-foreground/10 bg-secondary/40">
            <div className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
              <Reveal>
                <h2 className="text-poster font-semibold tracking-[-0.03em]">{t.howTitle}</h2>
                <p className="mt-4 max-w-2xl text-pretty text-muted-foreground">{t.howBody}</p>
              </Reveal>

              <motion.ol
                className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8"
                initial="hidden"
                whileInView="show"
                viewport={viewport}
                variants={stagger}
              >
                {steps.map((s, i) => (
                  <motion.li key={s.title} variants={fadeUp} className="group">
                    <span
                      aria-hidden
                      className="block font-display text-6xl font-bold leading-none text-primary/25 transition-colors duration-300 group-hover:text-primary/50"
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <s.icon className="mt-4 size-6 text-primary transition-transform duration-300 ease-out group-hover:-translate-y-0.5 icon-bold" />
                    <h3 className="mt-3 text-lg font-semibold tracking-tight">{s.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
                  </motion.li>
                ))}
              </motion.ol>
            </div>
          </section>

          {/* ---- cta ---- */}
          <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
            <Reveal>
              <div className="grid gap-8 rounded-[var(--radius-lg)] bg-[image:var(--gradient-premium)] p-9 text-white shadow-[var(--shadow-lift)] sm:p-12 lg:grid-cols-[1.3fr_0.7fr] lg:items-center">
                <div>
                  <h2 className="text-poster font-semibold tracking-[-0.03em]">{t.landingCtaTitle}</h2>
                  <p className="mt-4 max-w-xl text-pretty text-white/75">{t.landingCtaBody}</p>
                </div>
                <div className="flex flex-wrap gap-3 lg:justify-end">
                  <Button
                    asChild
                    size="lg"
                    variant="secondary"
                    className="group relative overflow-hidden shadow-[var(--shadow-lift)]"
                  >
                    <a href="/auth">
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-foreground/10 transition-transform duration-700 ease-out group-hover:translate-x-[420%] motion-reduce:hidden"
                      />
                      {t.landingCta}
                      <ArrowRight className="rtl:-scale-x-100" />
                    </a>
                  </Button>
                </div>
              </div>
            </Reveal>
          </section>
        </main>

        <footer className="border-t border-foreground/10 py-8">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-5 px-4 sm:flex-row sm:items-center sm:px-6">
            <div>
              <Brand size="sm" />
              <p className="mt-2 text-sm text-muted-foreground">{t.landingFooterTag}</p>
            </div>
            <div className="flex gap-2">
              <a
                aria-label="Email"
                className="grid size-9 place-items-center rounded-lg border border-foreground/10 transition-colors hover:border-primary hover:bg-secondary hover:text-primary"
                href="mailto:anessme6@gmail.com"
              >
                <Mail className="size-4" />
              </a>
              <a
                aria-label="Phone"
                className="grid size-9 place-items-center rounded-lg border border-foreground/10 transition-colors hover:border-primary hover:bg-secondary hover:text-primary"
                href="tel:+213798798022"
              >
                <Phone className="size-4 rtl:-scale-x-100" />
              </a>
              <a
                aria-label="WhatsApp"
                className="grid size-9 place-items-center rounded-lg border border-foreground/10 transition-colors hover:border-primary hover:bg-secondary hover:text-primary"
                href="https://wa.me/213798798022"
                rel="noreferrer"
                target="_blank"
              >
                <MessageCircle className="size-4" />
              </a>
            </div>
          </div>
        </footer>

        <FeedbackTab />
      </div>
    </MotionConfig>
  );
}

import { CountUp } from "@/components/CountUp";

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
