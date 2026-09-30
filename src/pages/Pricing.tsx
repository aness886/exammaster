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

  const price = tiers
    ? seats >= 10
      ? { unit: 25000, total: 25000 * seats }
      : seats >= 5
        ? { unit: 30000, total: 30000 * seats }
        : { unit: tiers.single.unit, total: tiers.single.unit * seats }
    : null;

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

  return (
    <AppShell width="max-w-4xl" crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.semesterPass }]}>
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
        className="mx-auto mt-10 max-w-md"
      >
        <Card className="card-lift relative overflow-hidden py-0 glow-primary">
          <div aria-hidden className="grad-bg h-1.5" />
          <CardContent className="px-6 py-8 text-center">
            <TrophyArt className="mx-auto w-28" />
            <p className="mt-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {t.allAccessPass}
            </p>
            <div className="mt-3 flex items-end justify-center gap-1">
              <span className="text-6xl font-extrabold tracking-tight">
                {price ? Math.round(price.unit / 100) : "350"}
              </span>
              <span className="mb-2 text-xl font-bold text-muted-foreground">DZD</span>
              <span className="mb-2 text-sm text-muted-foreground">
                {seats > 1 ? `/ ${t.seat}` : t.perSemester}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {seats > 1
                ? interpolate(t.seatsLabel, { n: seats })
                : t.daysOfAccess}
            </p>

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
                {/* Group seats */}
                <div className="rounded-xl border border-border bg-muted/40 p-3 text-start">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      <Users className="size-4 text-primary" />
                      {t.groupPricing}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-7"
                        disabled={seats <= 1}
                        onClick={() => setSeats((s) => Math.max(1, s - 1))}
                        aria-label="-"
                      >
                        <Minus className="size-3.5" />
                      </Button>
                      <span className="w-9 text-center text-sm font-bold tabular-nums">{seats}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-7"
                        disabled={seats >= 100}
                        onClick={() => setSeats((s) => Math.min(100, s + 1))}
                        aria-label="+"
                      >
                        <Plus className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t.groupHint}</p>
                  {seats > 1 && price && (
                    <p className="mt-2 flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">
                        {interpolate(t.perSeat, { n: String(Math.round(price.unit / 100)) })}
                      </span>
                      <span className="font-bold text-primary">
                        {formatDZD(price.total, locale)}
                      </span>
                    </p>
                  )}
                </div>

                <Button onClick={buy} disabled={buying} className="h-12 w-full gap-2" size="lg">
                  {buying ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      {t.startingCheckout}
                    </>
                  ) : (
                    <>
                      <Lock className="size-4" />
                      {seats > 1
                        ? interpolate(t.buySeats, { n: seats })
                        : t.buyPass350}
                    </>
                  )}
                </Button>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <p className="text-xs leading-relaxed text-muted-foreground">{t.paymentHint}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      <div className="mx-auto mt-10 grid max-w-2xl gap-4 sm:grid-cols-3">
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
