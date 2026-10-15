import { ArrowRight, Check, Mail, MessageCircle, Phone } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n } from "@/i18n/i18n";
import { Brand } from "@/components/Brand";
import { AnswerSheetArt } from "@/components/Illustrations";
import { FeedbackTab } from "@/components/FeedbackTab";
import { NavDrawer } from "@/components/NavDrawer";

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

/**
 * Landing, set as an exam paper: ruled masthead, numbered index, ghost
 * numerals, an ink CTA block. No pill badges, gradient text, blob backdrops,
 * floating soft-shadow cards or rounded icon tiles — the SaaS-page furniture.
 */
export default function Landing() {
  const { isAuthenticated, isLoading } = useAuth();
  const { t } = useI18n();

  const features = [
    { title: t.featureBankTitle, body: t.featureBankBody },
    { title: t.featureTimerTitle, body: t.featureTimerBody },
    { title: t.featureNavTitle, body: t.featureNavBody },
    { title: t.featureGradeTitle, body: t.featureGradeBody },
    { title: t.featureHistoryTitle, body: t.featureHistoryBody },
  ];

  const stats = [
    { label: t.tickerQuestions, value: "300+" },
    { label: t.tickerPass, value: "350 DZD" },
    { label: t.tickerAttempts, value: "∞" },
  ];

  const steps = [
    { title: t.howStep1Title, body: t.howStep1Body },
    { title: t.howStep2Title, body: t.howStep2Body },
    { title: t.howStep3Title, body: t.howStep3Body },
  ];

  const quotes = [
    { quote: t.testimonial1Quote, name: t.testimonial1Name, role: t.testimonial1Role },
    { quote: t.testimonial2Quote, name: t.testimonial2Name, role: t.testimonial2Role },
    { quote: t.testimonial3Quote, name: t.testimonial3Name, role: t.testimonial3Role },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <EntranceObserver />
      <a href="#main" className="skip-link">
        {t.skipToContent}
      </a>

      {/* ---------------------------------------------------------------- nav */}
      <header className="sticky top-0 z-40 border-b border-foreground/15 bg-background">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
            <NavDrawer />
            <Brand className="min-w-0" />
          </div>
          <nav className="hidden min-w-0 shrink items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
            <a href="#features" className="transition-colors hover:text-foreground">
              {t.landingFeatures}
            </a>
            <a href="#how" className="transition-colors hover:text-foreground">
              {t.landingHowNav}
            </a>
          </nav>
          <div className="flex min-w-0 shrink items-center gap-1 sm:gap-1.5">
            {/* Duplicated in NavDrawer's Preferences on small screens (the header is too narrow there). */}
            <div className="hidden items-center gap-1 sm:flex sm:gap-1.5">
              <LanguageSwitcher compact />
              <ThemeToggle />
            </div>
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

      <main id="main">
        {/* ------------------------------------------------------------- hero */}
        <section className="border-b border-foreground/15">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-foreground/15 py-3 text-xs text-muted-foreground">
              <span>{t.landingBadge}</span>
              <span className="font-mono tabular-nums">350 DZD</span>
            </div>

            <div className="grid items-start gap-10 pb-16 pt-10 sm:pt-14 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
              <div>
                <h1 className="fade-up-start text-balance text-hero font-semibold leading-[0.98] tracking-tight">
                  {t.landingHeroTitle1} {t.landingHeroTitle2}
                </h1>

                <p className="mt-6 max-w-xl text-pretty text-lg leading-relaxed text-muted-foreground">
                  {t.landingHeroBody}
                </p>

                <div className="mt-9 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                  <Button size="lg" asChild className="h-12 gap-2 px-7 text-[15px]">
                    <a href="/auth">
                      {t.landingCta}
                      <ArrowRight className="size-4 rtl:-scale-x-100" />
                    </a>
                  </Button>
                  <a
                    href="#how"
                    className="inline-flex h-12 items-center px-1 text-[15px] font-medium underline decoration-foreground/30 underline-offset-[6px] transition-colors hover:decoration-foreground"
                  >
                    {t.landingHow}
                  </a>
                </div>

                <ul className="mt-10 grid gap-x-8 gap-y-3 border-t border-foreground/15 pt-6 text-sm sm:grid-cols-3">
                  {[t.featureOneTime, t.featureTrackProgress, t.featureRealTiming].map((label) => (
                    <li key={label} className="flex items-start gap-2 text-muted-foreground">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>{label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="fade-up-start mx-auto w-full max-w-sm lg:max-w-none">
                <AnswerSheetArt className="w-full" />
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ stats */}
        <section className="border-b border-foreground/15">
          <dl className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-14 gap-y-6 px-4 py-9 sm:px-6">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="font-mono text-[11px] text-muted-foreground">{s.label}</dt>
                <dd className="mt-1.5 font-display text-3xl font-semibold tabular-nums">{s.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* --------------------------------------------------------- features */}
        <section id="features" className="border-b border-foreground/15 py-16 sm:py-20">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
              <h2 className="text-balance text-display font-semibold tracking-tight">
                {t.landingFeaturesTitle}
              </h2>
              <p className="text-pretty text-base leading-relaxed text-muted-foreground lg:pt-2">
                {t.landingFeaturesBody}
              </p>
            </div>

            <ol className="mt-12 divide-y divide-foreground/15 border-t border-foreground/15">
              {features.map((f, i) => (
                <li key={f.title} className="grid gap-x-8 gap-y-2 py-6 sm:grid-cols-[4rem_1fr]">
                  <span className="font-mono text-sm tabular-nums text-muted-foreground">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="max-w-2xl">
                    <h3 className="text-lg font-semibold tracking-tight">{f.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            {/* Pass block, set as a printed callout rather than a gradient card */}
            <div className="mt-10 grid gap-6 border-s-4 border-primary bg-secondary/60 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <p className="font-mono text-[11px] text-primary">350 DZD</p>
                <h3 className="mt-2 text-xl font-semibold tracking-tight">{t.landingPassCardTitle}</h3>
                <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
                  {t.landingPassCardBody}
                </p>
              </div>
              <Button asChild className="w-fit gap-2">
                <a href="/auth">
                  {t.landingGetPass}
                  <ArrowRight className="size-4 rtl:-scale-x-100" />
                </a>
              </Button>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------- how it works */}
        <section id="how" className="border-b border-foreground/15 py-16 sm:py-20">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
              <h2 className="text-balance text-display font-semibold tracking-tight">{t.howTitle}</h2>
              <p className="text-pretty text-base leading-relaxed text-muted-foreground lg:pt-2">
                {t.howBody}
              </p>
            </div>

            <ol className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
              {steps.map((s, i) => (
                <li key={s.title}>
                  <span className="block font-display text-5xl font-semibold leading-none tabular-nums text-primary/30">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ---------------------------------------------------- testimonials */}
        <section className="border-b border-foreground/15 py-16 sm:py-20">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
              <h2 className="text-balance text-display font-semibold tracking-tight">
                {t.testimonialsTitle}
              </h2>
              <p className="text-pretty text-base leading-relaxed text-muted-foreground lg:pt-2">
                {t.testimonialsBody}
              </p>
            </div>

            <div className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
              {quotes.map((item) => (
                <figure key={item.name} className="border-t-2 border-foreground pt-5">
                  <blockquote className="font-display text-lg leading-snug text-foreground/90">
                    “{item.quote}”
                  </blockquote>
                  <figcaption className="mt-4 font-mono text-[11px] text-muted-foreground">
                    {item.name} — {item.role}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* --------------------------------------------------------------- CTA */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="grid gap-8 border border-foreground/20 bg-foreground p-8 text-background sm:p-12 lg:grid-cols-[1.3fr_0.7fr] lg:items-end">
              <div>
                <h2 className="max-w-2xl text-balance text-display font-semibold tracking-tight">
                  {t.landingCtaTitle}
                </h2>
                <p className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-background/70">
                  {t.landingCtaBody}
                </p>
              </div>
              <div className="flex flex-col items-stretch gap-3 sm:flex-row lg:justify-end">
                <Button
                  asChild
                  size="lg"
                  className="h-12 gap-2 bg-background px-7 text-[15px] text-foreground hover:bg-background/90"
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
                  className="h-12 gap-2 border-background/35 bg-transparent px-7 text-[15px] text-background hover:bg-background/10 hover:text-background"
                >
                  <a href="#features">{t.landingFeatures}</a>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-foreground/15 py-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-5 px-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:px-6">
          <Brand size="sm" />
          <p className="text-center sm:text-start">{t.landingFooterTag}</p>
          <div className="flex items-center gap-2">
            <a
              href="mailto:anessme6@gmail.com"
              aria-label="anessme6@gmail.com"
              className="flex size-9 items-center justify-center border border-foreground/20 transition-colors hover:border-foreground hover:text-foreground"
            >
              <Mail className="size-4" />
            </a>
            <a
              href="tel:+213798798022"
              aria-label="0798 79 80 22"
              className="flex size-9 items-center justify-center border border-foreground/20 transition-colors hover:border-foreground hover:text-foreground"
            >
              <Phone className="size-4 rtl:-scale-x-100" />
            </a>
            <a
              href="https://wa.me/213798798022"
              target="_blank"
              rel="noreferrer"
              aria-label="WhatsApp"
              className="flex size-9 items-center justify-center border border-foreground/20 transition-colors hover:border-foreground hover:text-foreground"
            >
              <MessageCircle className="size-4" />
            </a>
          </div>
        </div>
      </footer>

      <FeedbackTab />
    </div>
  );
}
