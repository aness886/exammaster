import { animate, AnimatePresence, motion, MotionConfig, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import {
  ArrowRight,
  Check,
  CheckCheck,
  ClipboardCheck,
  Compass,
  CreditCard,
  History,
  Library,
  Mail,
  MessageCircle,
  Phone,
  Timer,
  UserPlus,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { TactileButton } from "@/components/TactileButton";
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

const OPTION_LETTERS = ["A", "B", "C", "D"];

/**
 * A live OMR bubble sheet. The product is a timed MCQ paper, so the hero shows
 * the real artefact: it marks itself on arrival, runs a live countdown, tilts
 * toward the pointer, and slams a completion stamp. The first click or keypress
 * hands control to the visitor. Keyboard-operable buttons.
 */
const AUTO_PICKS: [number, number][] = [
  [0, 1],
  [1, 0],
  [2, 3],
  [3, 1],
];
const DEMO_SECONDS = 5 * 60;

function OmrDemo() {
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [auto, setAuto] = useState(true);
  const [secs, setSecs] = useState(DEMO_SECONDS);
  const started = useRef(false);
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const inView = useInView(rootRef, { once: true, amount: 0.4 });
  const [finePointer] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches
  );
  const struck = Object.keys(picks).length;

  // Self-marking demo: runs once, until the visitor takes over.
  useEffect(() => {
    if (!inView || reduce || !auto || started.current) return;
    started.current = true;
    const timers = AUTO_PICKS.map(([q, o], i) =>
      window.setTimeout(() => setPicks((p) => ({ ...p, [q]: o })), 700 + i * 550)
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [inView, reduce, auto]);

  // Live exam countdown, starts when the sheet scrolls into view.
  useEffect(() => {
    if (!inView) return;
    const id = window.setInterval(() => setSecs((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, [inView]);

  // Pointer tilt, fine pointers only.
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [5, -5]), { stiffness: 200, damping: 20 });
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-6, 6]), { stiffness: 200, damping: 20 });

  const mm = String(Math.floor(secs / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");

  return (
    <motion.div
      ref={rootRef}
      className="relative"
      style={
        reduce || !finePointer ? undefined : { rotateX, rotateY, transformPerspective: 900 }
      }
      onMouseMove={(e) => {
        if (reduce || !finePointer) return;
        const r = rootRef.current?.getBoundingClientRect();
        if (!r) return;
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onMouseLeave={() => {
        mx.set(0);
        my.set(0);
      }}
    >
      {/* hard offset accent block — the shared poster device */}
      <span aria-hidden className="absolute inset-0 translate-x-3 translate-y-3 bg-primary" />
      <div className="relative border-2 border-foreground/25 bg-card">
        <div className="flex items-baseline justify-between border-b-2 border-foreground/25 bg-foreground px-4 py-2.5 text-background">
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em]">
            {String(struck).padStart(2, "0")} / 04
          </span>
          <span className="font-mono text-[11px] font-bold tabular-nums tracking-[0.14em]">
            {mm}:{ss}
          </span>
          <span className="flex gap-1" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`size-1.5 ${i < struck ? "bg-background" : "bg-background/30"}`} />
            ))}
          </span>
        </div>

        <ul className="divide-y divide-foreground/12">
          {[0, 1, 2, 3].map((q) => (
            <li key={q} className="flex items-center gap-3 px-4 py-3">
              <span className="w-6 font-mono text-[11px] font-bold tabular-nums text-muted-foreground">
                {String(q + 1).padStart(2, "0")}
              </span>
              <span className="flex flex-1 gap-2">
                {OPTION_LETTERS.map((letter, o) => {
                  const active = picks[q] === o;
                  return (
                    <button
                      key={letter}
                      type="button"
                      aria-pressed={active}
                      aria-label={`${q + 1}${letter}`}
                      onClick={() => {
                        setAuto(false);
                        setPicks((p) => (p[q] === o ? { ...p, [q]: -1 } : { ...p, [q]: o }));
                      }}
                      className={`grid size-8 cursor-pointer place-items-center rounded-[2px] border-2 font-mono text-[11px] font-bold transition-[background-color,border-color,box-shadow,transform] duration-150 ease-out motion-safe:active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                        active
                          ? "border-foreground bg-primary text-primary-foreground shadow-[2px_2px_0_0_var(--color-foreground)]"
                          : "border-foreground/25 text-muted-foreground hover:-translate-y-px hover:border-primary hover:text-primary"
                      }`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <AnimatePresence>
        {struck >= 4 && (
          <motion.div
            aria-hidden
            initial={{ opacity: 0, scale: 2.2, rotate: -30 }}
            animate={{ opacity: 1, scale: 1, rotate: -12 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ type: "spring", stiffness: 380, damping: 17 }}
            className="pointer-events-none absolute -bottom-5 end-6 flex items-center gap-2 border-[3px] border-primary bg-card px-4 py-2 shadow-[4px_4px_0_0_var(--color-primary)]"
          >
            <Check className="size-5 text-primary" strokeWidth={3} />
            <span className="font-mono text-sm font-bold tabular-nums">04 / 04</span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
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
          <span aria-hidden className="size-1 bg-primary" />
        </span>
      ))}
    </span>
  ));

  return (
    <div className="marquee overflow-hidden border-y-2 border-foreground/20 py-3">
      <div className="marquee-track flex w-max">{repeated}</div>
    </div>
  );
}

/**
 * Landing, set as a printed exam poster: oversized Fraunces headline, hard
 * offset blocks, ruled index, ghost numerals, an ink CTA panel. No pill
 * badges, gradient text, blob backdrops or floating soft-shadow cards.
 */
export default function Landing() {
  const { isAuthenticated } = useAuth();
  const { t } = useI18n();

  const features = [
    { icon: Library, title: t.featureBankTitle, body: t.featureBankBody },
    { icon: Timer, title: t.featureTimerTitle, body: t.featureTimerBody },
    { icon: Compass, title: t.featureNavTitle, body: t.featureNavBody },
    { icon: CheckCheck, title: t.featureGradeTitle, body: t.featureGradeBody },
    { icon: History, title: t.featureHistoryTitle, body: t.featureHistoryBody },
  ];

  const stats = [
    { label: t.tickerQuestions, value: "300+" },
    { label: t.tickerPass, value: "350 DZD" },
    { label: t.tickerAttempts, value: "∞" },
  ];

  const steps = [
    { icon: UserPlus, title: t.howStep1Title, body: t.howStep1Body },
    { icon: CreditCard, title: t.howStep2Title, body: t.howStep2Body },
    { icon: ClipboardCheck, title: t.howStep3Title, body: t.howStep3Body },
  ];

  const quotes = [
    { quote: t.testimonial1Quote, name: t.testimonial1Name, role: t.testimonial1Role },
    { quote: t.testimonial2Quote, name: t.testimonial2Name, role: t.testimonial2Role },
    { quote: t.testimonial3Quote, name: t.testimonial3Name, role: t.testimonial3Role },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-background text-foreground">
        <EntranceObserver />
        <a className="skip-link" href="#main">
          {t.skipToContent}
        </a>

        <header className="sticky top-0 z-40 border-b-2 border-foreground/20 bg-background">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-1">
              <NavDrawer />
              <Brand />
            </div>
            <nav className="hidden items-center gap-7 text-sm font-semibold md:flex">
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
          <section className="mx-auto w-full max-w-6xl px-4 pb-14 pt-14 sm:px-6 sm:pt-20">
            <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
              <div>
                <span className="fade-up-start inline-flex items-center gap-2 border-2 border-foreground/20 bg-secondary px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.18em]">
                  {t.landingBadge}
                </span>

                <h1 className="fade-up-start fade-up-delay-1 mt-6 text-balance font-semibold text-mega tracking-[-0.035em]">
                  {t.landingHeroTitle1}{" "}
                  <span className="text-primary">{t.landingHeroTitle2}</span>
                </h1>
                <motion.span
                  aria-hidden
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={viewport}
                  transition={{ duration: 0.7, ease: EASE, delay: 0.5 }}
                  className="mt-6 block h-1.5 w-40 origin-left bg-primary rtl:origin-right"
                />

                <p className="fade-up-start fade-up-delay-2 mt-6 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
                  {t.landingHeroBody}
                </p>

                <div className="fade-up-start fade-up-delay-3 mt-8 flex flex-wrap items-center gap-4">
                  <TactileButton asChild size="lg">
                    <a href="/auth">
                      {t.landingCta}
                      <ArrowRight className="rtl:-scale-x-100" />
                    </a>
                  </TactileButton>
                  <a
                    className="border-b-2 border-foreground/30 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
                    href="#how"
                  >
                    {t.landingHow}
                  </a>
                </div>

                <ul className="fade-up-start fade-up-delay-4 mt-9 grid gap-3 border-t-2 border-foreground/20 pt-6 sm:grid-cols-3">
                  {[t.featureOneTime, t.featureTrackProgress, t.featureRealTiming].map((label) => (
                    <li key={label} className="flex items-start gap-2 text-sm font-semibold">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>{label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="fade-up-start fade-up-delay-2">
                <OmrDemo />
              </div>
            </div>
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
              className="mt-12 border-t-2 border-foreground/20"
              initial="hidden"
              whileInView="show"
              viewport={viewport}
              variants={stagger}
            >
              {features.map((f, i) => (
                <motion.li
                  key={f.title}
                  variants={fadeUp}
                  className="group grid gap-4 border-b-2 border-foreground/15 py-6 transition-colors hover:bg-secondary/50 sm:grid-cols-[4.5rem_2.5rem_1fr] sm:items-baseline sm:gap-6"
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
              <div className="relative">
                <span aria-hidden className="absolute inset-0 translate-x-2.5 translate-y-2.5 bg-foreground" />
                <div className="relative grid gap-6 border-2 border-foreground bg-foreground p-7 text-background lg:grid-cols-[1fr_auto] lg:items-center">
                  <div>
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-background/60">
                      350 DZD
                    </span>
                    <h3 className="mt-2 text-title font-semibold tracking-tight">{t.landingPassCardTitle}</h3>
                    <p className="mt-2 max-w-xl text-sm text-background/70">{t.landingPassCardBody}</p>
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
          <section id="how" className="border-y-2 border-foreground/20 bg-secondary/40">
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

          {/* ---- testimonials ---- */}
          <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
            <Reveal>
              <h2 className="text-poster font-semibold tracking-[-0.03em]">{t.testimonialsTitle}</h2>
              <p className="mt-4 max-w-2xl text-pretty text-muted-foreground">{t.testimonialsBody}</p>
            </Reveal>

            <div className="marquee mt-12 overflow-hidden">
              <div className="marquee-track flex w-max">
                {quotes.map((q) => (
                  <figure
                    key={q.name}
                    className="w-[18rem] shrink-0 border-2 border-foreground/20 bg-card p-5 me-8 sm:w-[22rem]"
                  >
                    <blockquote className="font-display text-base leading-snug">“{q.quote}”</blockquote>
                    <figcaption className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                      {q.name} — {q.role}
                    </figcaption>
                  </figure>
                ))}
                {quotes.map((q) => (
                  <figure
                    key={`dup-${q.name}`}
                    aria-hidden
                    className="w-[18rem] shrink-0 border-2 border-foreground/20 bg-card p-5 me-8 sm:w-[22rem]"
                  >
                    <blockquote className="font-display text-base leading-snug">“{q.quote}”</blockquote>
                    <figcaption className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                      {q.name} — {q.role}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>

          {/* ---- cta ---- */}
          <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
            <Reveal>
              <div className="grid gap-8 border-2 border-foreground bg-foreground p-9 text-background sm:p-12 lg:grid-cols-[1.3fr_0.7fr] lg:items-center">
                <div>
                  <h2 className="text-poster font-semibold tracking-[-0.03em]">{t.landingCtaTitle}</h2>
                  <p className="mt-4 max-w-xl text-pretty text-background/70">{t.landingCtaBody}</p>
                </div>
                <div className="flex flex-wrap gap-3 lg:justify-end">
                  <TactileButton
                    asChild
                    size="lg"
                    variant="paper"
                    className="group relative overflow-hidden"
                  >
                    <a href="/auth">
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-foreground/10 transition-transform duration-700 ease-out group-hover:translate-x-[420%] motion-reduce:hidden"
                      />
                      {t.landingCta}
                      <ArrowRight className="rtl:-scale-x-100" />
                    </a>
                  </TactileButton>
                  <Button
                    asChild
                    size="lg"
                    variant="outline"
                    className="border-background/35 bg-transparent text-background hover:border-background hover:bg-background/10 hover:text-background"
                  >
                    <a href="#features">{t.landingFeatures}</a>
                  </Button>
                </div>
              </div>
            </Reveal>
          </section>
        </main>

        <footer className="border-t-2 border-foreground/20 py-8">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-5 px-4 sm:flex-row sm:items-center sm:px-6">
            <div>
              <Brand size="sm" />
              <p className="mt-2 text-sm text-muted-foreground">{t.landingFooterTag}</p>
            </div>
            <div className="flex gap-2">
              <a
                aria-label="Email"
                className="grid size-9 place-items-center border-2 border-foreground/20 transition-colors hover:border-primary hover:bg-secondary hover:text-primary"
                href="mailto:anessme6@gmail.com"
              >
                <Mail className="size-4" />
              </a>
              <a
                aria-label="Phone"
                className="grid size-9 place-items-center border-2 border-foreground/20 transition-colors hover:border-primary hover:bg-secondary hover:text-primary"
                href="tel:+213798798022"
              >
                <Phone className="size-4 rtl:-scale-x-100" />
              </a>
              <a
                aria-label="WhatsApp"
                className="grid size-9 place-items-center border-2 border-foreground/20 transition-colors hover:border-primary hover:bg-secondary hover:text-primary"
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

/** Numeric stat values count up when scrolled into view; non-numeric ones render as-is. */
function CountUp({ value }: { value: string }) {
  const m = /^(\d+)(.*)$/.exec(value);
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  const to = m ? parseInt(m[1], 10) : 0;
  const [n, setN] = useState(reduce ? to : 0);
  useEffect(() => {
    if (!inView || reduce || !/^(\d+)/.test(value)) return;
    const controls = animate(0, to, {
      duration: 1.5,
      ease: EASE,
      onUpdate: (v) => setN(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, reduce, value, to]);
  if (!m) return <span className="tabular-nums">{value}</span>;
  return (
    <span ref={ref} className="tabular-nums">
      {n}
      {m[2]}
    </span>
  );
}

/** Ruled stat row, kept as its own component so the map stays readable. */
function RevealGroupRow({ stats }: { stats: { label: string; value: string }[] }) {
  return (
    <motion.dl
      className="grid gap-px border-2 border-foreground/20 bg-foreground/15 sm:grid-cols-3"
      initial="hidden"
      whileInView="show"
      viewport={viewport}
      variants={stagger}
    >
      {stats.map((s) => (
        <motion.div key={s.label} variants={fadeUp} className="bg-background px-6 py-7">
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
