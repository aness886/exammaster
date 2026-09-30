import { useAction, useQuery } from "convex/react";
import { motion } from "framer-motion";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useAccess } from "@/hooks/use-access";
import { useI18n, interpolate, formatDZD } from "@/i18n/i18n";
import { AppShell } from "@/components/AppShell";
import { TrophyArt } from "@/components/Illustrations";
import {
  Check,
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
  const [seats, setSeats] = useState(1);
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const SINGLE = tiers?.single.unit ?? 35000;

  /** Per-seat price for the current seat count, using the server's tiers. */
  const unit = tiers
    ? [...tiers.tiers]
        .sort((a, b) => b.minSeats - a.minSeats)
        .find((tier) => seats >= tier.minSeats)?.unit ?? tiers.single.unit
    : seats >= 10
      ? 25000
      : seats >= 5
        ? 30000
        : SINGLE;
  const total = unit * seats;
  const saved = SINGLE * seats - total;

  const buy = async () => {
    setBuying(true);
    setError(null);
    try {
      const url = await createCheckout({ seats });
      if (url) window.location.href = url;
      else setError("Couldn't start checkout. Please try again.");
    } catch (err) {
      console.error("Checkout failed:", err);
      const msg = err instanceof Error ? err.message : "";
      setError(
        msg.includes("not configured") ? t.paymentsNotReady : t.checkoutFailed,
      );
      setBuying(false);
    }
  };

  const formatDate = (ms: number) =>
    new Date(ms).toLocaleDateString(locale, {
      month: "long",
      day: "numeric",
      year: "numeric",
    });

  const dzd = (centimes: number) => Math.round(centimes / 100);

  return (
    <AppShell width="max-w-5xl" crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.semesterPass }]}>
      <div className="text-center">
        <Badge variant="outline" className="gap-1.5 border-primary/25 bg-primary/5 px-3 py-1 text-primary">
          <Sparkles className="size-3.5" />
          {t.onePaymentSemester}
        </Badge>
        <h1 className="mt-5 text-balance text-4xl font-extrabold tracking-tight sm:text-5xl">
          {t.semesterPass}
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-pretty text-muted-foreground">{t.pricingBody}</p>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1, ease: [0.21, 0.47, 0.32, 0.98] }}
        className="mt-10 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]"
      >
        <Card className="card-lift relative overflow-hidden py-0 glow-primary">
          <div aria-hidden className="grad-bg h-1.5" />
          <CardContent className="px-6 py-8 text-center">
            <TrophyArt className="mx-auto w-28" />
            <p className="mt-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {t.allAccessPass}
            </p>
            <div className="mt-3 flex items-end justify-center gap-1">
              <span className="text-6xl font-extrabold tracking-tight tabular-nums">
                {dzd(SINGLE)}
              </span>
              <span className="mb-2 text-xl font-bold text-muted-foreground">DZD</span>
              <span className="mb-2 text-sm text-muted-foreground">{t.perSemester}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{t.daysOfAccess}</p>

            <ul className="mx-auto mt-7 max-w-xs space-y-2.5 text-start">
              {PERKS.map((perk, i) => (
                <motion.li
                  key={perk}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.2 + i * 0.06 }}
                  className="flex items-start gap-2.5 text-sm"
                >
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-chart-2/15 text-chart-2">
                    <Check className="size-3" />
                  </span>
                  <span>{t[perk]}</span>
                </motion.li>
              ))}
            </ul>

            {access.hasAccess ? (
              <div className="mt-8 space-y-3">
                <div className="rounded-xl border border-chart-2/30 bg-chart-2/10 px-4 py-3 text-sm">
                  <p className="font-semibold text-chart-2">{t.passActive}</p>
                  <p className="mt-0.5 text-muted-foreground">
                    {t.validThrough}{" "}
                    {access.accessUntil ? formatDate(access.accessUntil) : "—"}
                  </p>
                </div>
                <Button asChild className="w-full">
                  <Link to="/dashboard">{t.goToExams}</Link>
                </Button>
              </div>
            ) : (
              <div className="mt-8 space-y-3">
                <Button onClick={buy} disabled={buying} className="h-12 w-full gap-2" size="lg">
                  {buying ? (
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
                <p className="text-xs leading-relaxed text-muted-foreground">{t.paymentHint}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ------------------------------------------------- group purchase */}
        {!access.hasAccess && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2, ease: [0.21, 0.47, 0.32, 0.98] }}
          >
            <Card className="card-lift relative overflow-hidden py-0">
              <div aria-hidden className="grad-bg-soft absolute inset-0" />
              <CardContent className="relative py-6">
                <p className="flex items-center gap-1.5 text-sm font-bold">
                  <Users className="size-4 text-primary" />
                  {t.groupTitle}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {t.groupSubtitle}
                </p>

                {/* Seat stepper */}
                <div className="mt-5 flex items-center justify-between rounded-xl border border-border bg-background/60 p-2">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8"
                    disabled={seats <= 1}
                    onClick={() => setSeats((s) => Math.max(1, s - 1))}
                    aria-label={`${t.seats} -`}
                  >
                    <Minus className="size-3.5" />
                  </Button>
                  <div className="text-center">
                    <span className="block text-2xl font-extrabold tabular-nums leading-none">
                      {seats}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {seats === 1 ? t.soloLabel : t.seats}
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8"
                    disabled={seats >= 100}
                    onClick={() => setSeats((s) => Math.min(100, s + 1))}
                    aria-label={`${t.seats} +`}
                  >
                    <Plus className="size-3.5" />
                  </Button>
                </div>

                {/* Preset jumps */}
                <div className="mt-2 flex gap-1.5">
                  {[1, 5, 10, 25].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSeats(n)}
                      className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                        seats === n
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>

                {/* Price breakdown */}
                <dl className="mt-5 space-y-2 border-t border-border/60 pt-4 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-muted-foreground">{t.perPassLabel}</dt>
                    <dd className="font-semibold tabular-nums">
                      {interpolate(t.perSeat, { n: String(dzd(unit)) })}
                    </dd>
                  </div>
                  {saved > 0 && (
                    <div className="flex items-center justify-between">
                      <dt className="text-muted-foreground">{t.totalLabel}</dt>
                      <dd className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground line-through tabular-nums">
                          {formatDZD(SINGLE * seats, locale)}
                        </span>
                        <span className="font-bold text-chart-2 tabular-nums">
                          {formatDZD(total, locale)}
                        </span>
                      </dd>
                    </div>
                  )}
                </dl>

                {saved > 0 ? (
                  <p className="mt-3 flex items-center justify-center gap-1.5 rounded-lg bg-chart-2/12 px-3 py-2 text-xs font-bold text-chart-2">
                    <Sparkles className="size-3.5" />
                    {interpolate(t.savingsLabel, { n: String(dzd(saved)) })}
                  </p>
                ) : (
                  <p className="mt-3 rounded-lg bg-muted/60 px-3 py-2 text-center text-xs text-muted-foreground">
                    {t.groupHint}
                  </p>
                )}

                <Button
                  onClick={buy}
                  disabled={buying}
                  variant="outline"
                  className="mt-4 h-11 w-full gap-2"
                >
                  {buying ? <Loader2 className="size-4 animate-spin" /> : <Users className="size-4" />}
                  {interpolate(t.buySeats, { n: seats })}
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </motion.div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { icon: Timer, title: t.featureRealTiming, body: t.featureRealTimingBody },
          { icon: TrendingUp, title: t.featureTrackProgress, body: t.featureTrackProgressBody },
          { icon: ShieldCheck, title: t.featureOneTime, body: t.featureOneTimeBody },
        ].map((f, i) => (
          <motion.div
            key={f.title}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.3 + i * 0.07 }}
            className="card-lift p-4 text-center"
          >
            <div className="mx-auto flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/18 to-chart-4/10 text-primary ring-1 ring-inset ring-foreground/10">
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
