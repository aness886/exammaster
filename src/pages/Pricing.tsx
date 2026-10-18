import { useAction, useQuery } from "convex/react";
import { motion } from "framer-motion";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useAccess } from "@/hooks/use-access";
import { useI18n, interpolate, formatDZD } from "@/i18n/i18n";
import { AppShell } from "@/components/AppShell";
import { TrophyArt } from "@/components/Illustrations";
import {
  Check,
  CreditCard,
  GraduationCap,
  Loader2,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Timer,
  TrendingUp,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

const PERKS = ["perk1", "perk2", "perk3", "perk4", "perk5"] as const;

export default function Pricing() {
  const access = useAccess();
  const { t, locale } = useI18n();
  const createCheckout = useAction(api.payments.createCheckoutSession);
  const tiers = useQuery(api.payments.getPricingTiers);
  const years = useQuery(api.quality.listYears);

  const [groupOpen, setGroupOpen] = useState(false);
  const [seats, setSeats] = useState(10);
  const [buying, setBuying] = useState(false);
  const [buyingYear, setBuyingYear] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Every year costs the same, so one price drives the whole page.
  const SINGLE = tiers?.yearPrice ?? tiers?.single.unit ?? 350;

  const yearRows = years ?? [];
  const [selectedYearId, setSelectedYearId] = useState<string | null>(null);
  /** The year whose card is expanded: the first one still to buy, else the first. */
  const selected =
    yearRows.find((y) => y._id === selectedYearId) ??
    yearRows.find((y) => !access.hasPassFor(y._id)) ??
    yearRows[0];

  const unit = groupOpen
    ? [...(tiers?.tiers ?? [])]
        .sort((a, b) => b.minSeats - a.minSeats)
        .find((tier) => seats >= tier.minSeats)?.unit ?? SINGLE
    : SINGLE;
  const total = unit * seats;
  const saved = SINGLE * seats - total;

  const buy = async (seatCount: number, yearId: Id<"years">) => {
    setBuyingYear(String(yearId));
    if (seatCount > 1) setBuying(true);
    setError(null);
    try {
      const url = await createCheckout({ seats: seatCount, locale, yearId });
      if (url) window.location.href = url;
      else setError(t.checkoutFailed);
    } catch (err) {
      console.error("Checkout failed:", err);
      const msg = err instanceof Error ? err.message : "";
      setError(msg.includes("not configured") ? t.paymentsNotReady : t.checkoutFailed);
      setBuying(false);
      setBuyingYear(null);
    }
  };

  const formatDate = (ms: number) =>
    new Date(ms).toLocaleDateString(locale, {
      month: "long",
      day: "numeric",
      year: "numeric",
    });

  return (
    <AppShell
      width="max-w-3xl"
      crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.semesterPass }]}
    >
      {/* Animated gradient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      <div className="text-center">
        <Badge
          variant="outline"
          className="gap-1.5 border-primary/25 bg-primary/5 px-3 py-1 text-primary"
        >
          <Sparkles className="size-3.5" />
          {t.onePaymentSemester}
        </Badge>
        <h1 className="mt-5 text-balance text-hero font-semibold tracking-tight">
          {t.semesterPass}
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-pretty text-muted-foreground">
          {t.pricingBody}
        </p>
      </div>

      {/* ----------------------------------------------------- year picker */}
      <section className="mt-10">
        <h2 className="text-center text-sm font-bold uppercase tracking-wide text-muted-foreground">
          {t.chooseYear}
        </h2>
        {years === undefined ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card-soft h-36 animate-pulse" />
            ))}
          </div>
        ) : yearRows.length === 0 ? (
          <p className="mt-4 text-center text-sm text-muted-foreground">
            {t.noYearsYet}
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {yearRows.map((y, i) => {
              const owned = access.hasPassFor(y._id);
              const until = access.expiryFor(y._id);
              const isOpen = selected?._id === y._id;
              return (
                <motion.button
                  key={y._id}
                  type="button"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: i * 0.05 }}
                  onClick={() => setSelectedYearId(y._id as string)}
                  aria-pressed={isOpen}
                  className={`card-soft relative flex flex-col items-start gap-2 p-4 text-start transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    isOpen ? "ring-2 ring-primary" : "hover:ring-1 hover:ring-primary/40"
                  }`}
                >
                  <span className="flex w-full items-center gap-2">
                    <GraduationCap
                      className={`size-4 shrink-0 ${owned ? "text-primary" : "text-muted-foreground"}`}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-bold">{y.title}</span>
                    {owned ? (
                      <Badge
                        variant="outline"
                        className="shrink-0 gap-1 border-chart-2/40 px-2 py-0.5 text-[11px] text-chart-2"
                      >
                        <Check className="size-3" />
                        {t.yearOwned}
                      </Badge>
                    ) : (
                      <Lock className="size-3.5 shrink-0 text-muted-foreground/60" />
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {interpolate(t.modulesCount, { n: y.moduleCount })}
                  </span>
                  <span className="mt-auto flex w-full items-baseline gap-1.5 pt-1">
                    <span className="text-xl font-extrabold tabular-nums leading-none">
                      {SINGLE}
                    </span>
                    <span className="text-xs font-semibold text-muted-foreground">DZD</span>
                  </span>
                  {owned && until && (
                    <span className="text-[11px] font-medium text-chart-2">
                      {t.validThrough} {formatDate(until)}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        )}
      </section>

      {/* ------------------------------------------------------- the offer */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1, ease: [0.21, 0.47, 0.32, 0.98] }}
        className="mx-auto mt-6 max-w-md"
      >
        <Card className="card-lift relative overflow-hidden py-0">
          <div aria-hidden className="h-1.5 bg-[image:var(--gradient-primary)]" />
          <CardContent className="px-6 py-8 text-center">
            <TrophyArt className="mx-auto w-24" />
            <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {selected ? selected.title : t.allAccessPass}
            </p>

            <div className="mt-2 flex items-end justify-center gap-1.5">
              <span className="text-6xl font-extrabold tabular-nums leading-none tracking-tight">
                {SINGLE}
              </span>
              <span className="mb-1.5 text-lg font-bold text-muted-foreground">DZD</span>
            </div>
            <p className="mt-2 text-sm font-medium text-muted-foreground">
              {t.perYear} · {interpolate(t.daysOfAccess, { n: String(tiers?.passDays ?? 90) })}
            </p>

            {!selected ? (
              <div className="mt-8">
                <p className="text-sm text-muted-foreground">{t.noYearsYet}</p>
              </div>
            ) : access.hasPassFor(selected._id) ? (
              <div className="mt-8 space-y-3">
                <div className="rounded-xl border border-chart-2/30 bg-chart-2/10 px-4 py-3 text-sm">
                  <p className="font-semibold text-chart-2">{t.passActive}</p>
                  <p className="mt-0.5 text-muted-foreground">
                    {t.validThrough}{" "}
                    {access.expiryFor(selected._id)
                      ? formatDate(access.expiryFor(selected._id) as number)
                      : "—"}
                  </p>
                </div>
                <Button asChild className="h-12 w-full" size="lg">
                  <Link to={`/year/${selected._id}`}>{t.goToExams}</Link>
                </Button>
              </div>
            ) : (
              <div className="mt-8 space-y-3">
                <Button
                  onClick={() => void buy(1, selected._id)}
                  disabled={buyingYear !== null}
                  className="h-12 w-full gap-2"
                  size="lg"
                >
                  {buyingYear === selected._id ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      {t.startingCheckout}
                    </>
                  ) : (
                    <>
                      <Lock className="size-4" />
                      {t.buyPass350}
                    </>
                  )}
                </Button>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="size-3.5" />
                  {t.paymentHint}
                </p>
              </div>
            )}

            <ul className="mx-auto mt-7 max-w-xs space-y-2.5 border-t border-border/60 pt-7 text-start">
              {PERKS.map((perk, i) => (
                <motion.li
                  key={perk}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.2 + i * 0.06 }}
                  className="flex items-start gap-2.5 text-sm"
                >
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center bg-chart-2/15 text-chart-2">
                    <Check className="size-3" />
                  </span>
                  <span>{t[perk]}</span>
                </motion.li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </motion.div>

      {/* ------------------------------------------------- group purchase */}
      {!access.hasAllYears && selected && !access.hasPassFor(selected._id) && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.25 }}
          className="mx-auto mt-5 max-w-md"
        >
          <Card className="py-0">
            <CardContent className="px-5 py-4">
              <button
                type="button"
                onClick={() => setGroupOpen((o) => !o)}
                aria-expanded={groupOpen}
                className="flex w-full items-center gap-3 text-start"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Users className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">{t.groupTitle}</span>
                  <span className="block text-xs text-muted-foreground">
                    {t.groupSubtitle}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-bold text-chart-2">
                  {groupOpen ? t.close : t.learnMore}
                </span>
              </button>

              {groupOpen && (
                <div className="mt-4 border-t border-border/60 pt-4">
                  <p className="mb-3 text-xs text-muted-foreground">
                    {interpolate(t.groupForYear, { year: selected.title })}
                  </p>
                  <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-2">
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-9"
                      disabled={seats <= 1}
                      onClick={() => setSeats((s) => Math.max(1, s - 1))}
                      aria-label={`${t.seats} -`}
                    >
                      <Minus className="size-4" />
                    </Button>
                    <div className="text-center">
                      <span className="block text-2xl font-extrabold tabular-nums leading-none">
                        {seats}
                      </span>
                      <span className="text-[11px] text-muted-foreground">{t.seats}</span>
                    </div>
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-9"
                      disabled={seats >= 100}
                      onClick={() => setSeats((s) => Math.min(100, s + 1))}
                      aria-label={`${t.seats} +`}
                    >
                      <Plus className="size-4" />
                    </Button>
                  </div>

                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {[5, 10, 25, 50].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setSeats(n)}
                        className={`rounded-lg border px-2 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                          seats === n
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{t.perPassLabel}</span>
                    <span className="font-semibold tabular-nums">
                      {interpolate(t.perSeat, { n: String(unit) })}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-sm font-semibold">{t.totalLabel}</span>
                    <span className="text-lg font-extrabold tabular-nums">
                      {formatDZD(total, locale)}
                    </span>
                  </div>

                  {saved > 0 && (
                    <p className="mt-3 flex items-center justify-center gap-1.5 rounded-lg bg-chart-2/12 px-3 py-2 text-xs font-bold text-chart-2">
                      <Sparkles className="size-3.5" />
                      {interpolate(t.savingsLabel, { n: String(saved) })}
                    </p>
                  )}

                  <Button
                    onClick={() => void buy(seats, selected._id)}
                    disabled={buying}
                    variant="outline"
                    className="mt-3 h-11 w-full gap-2"
                  >
                    {buying ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Users className="size-4" />
                    )}
                    {interpolate(t.buySeats, { n: seats })}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* --------------------------------------------------------- payment */}
      <p className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <CreditCard className="size-3.5" />
          CIB · Edahabia
        </span>
        <span aria-hidden>·</span>
        <span className="flex items-center gap-1.5">
          <Lock className="size-3.5" />
          {t.secureCheckout}
        </span>
      </p>

      {/* -------------------------------------------------------- features */}
      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        {[
          { icon: Timer, title: t.featureRealTiming, body: t.featureRealTimingBody },
          { icon: TrendingUp, title: t.featureTrackProgress, body: t.featureTrackProgressBody },
          { icon: ShieldCheck, title: t.featureOneTime, body: t.featureOneTimeBody },
        ].map((f, i) => (
          <motion.div
            key={f.title}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.4, delay: i * 0.07 }}
            className="card-lift p-4 text-center"
          >
            <div className="mx-auto flex size-10 items-center justify-center rounded-md border border-foreground/10 bg-secondary text-primary">
              <f.icon className="size-[18px]" />
            </div>
            <p className="mt-3 text-sm font-bold">{f.title}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{f.body}</p>
          </motion.div>
        ))}
      </div>
    </AppShell>
  );
}
