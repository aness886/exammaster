import { useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { useAccess } from "@/hooks/use-access";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n, formatDZD } from "@/i18n/i18n";
import logo from "@/assets/logo.svg";
import { Check, Loader2, Lock, ShieldCheck, Sparkles, Timer, TrendingUp } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

const PERKS = ["perk1", "perk2", "perk3", "perk4", "perk5"] as const;

export default function Pricing() {
  const { user } = useAuth();
  const access = useAccess();
  const { t, locale } = useI18n();
  const createCheckout = useAction(api.payments.createCheckoutSession);
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buy = async () => {
    setBuying(true);
    setError(null);
    try {
      const url = await createCheckout({});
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
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <img src={logo} alt="QuizHall" className="size-8 rounded-lg" />
            <span className="text-[17px] font-bold tracking-tight">QuizHall</span>
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            <ThemeToggle />
            <Button asChild variant="outline" size="sm">
              <Link to="/dashboard">{t.dashboardShort}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6">
        <div className="text-center">
          <Badge variant="outline" className="gap-1.5 border-primary/25 bg-primary/5 px-3 py-1 text-primary">
            <Sparkles className="size-3.5" />
            {t.onePaymentSemester}
          </Badge>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight">{t.semesterPass}</h1>
          <p className="mx-auto mt-3 max-w-lg text-muted-foreground">{t.pricingBody}</p>
        </div>

        <Card className="card-soft mx-auto mt-10 max-w-md py-0">
          <CardContent className="py-8 text-center">
            <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              {t.allAccessPass}
            </p>
            <div className="mt-3 flex items-end justify-center gap-1">
              <span className="text-6xl font-extrabold tracking-tight">350 DZD</span>
              <span className="mb-2 text-muted-foreground">{t.perSemester}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{t.daysOfAccess}</p>

            <ul className="mx-auto mt-7 max-w-xs space-y-2.5 text-start">
              {PERKS.map((perk) => (
                <li key={perk} className="flex items-start gap-2.5 text-sm">
                  <Check className="mt-0.5 size-4 shrink-0 text-chart-2" />
                  <span>{t[perk]}</span>
                </li>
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
                <Button onClick={buy} disabled={buying} className="w-full gap-2" size="lg">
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
                <p className="text-xs text-muted-foreground">{t.paymentHint}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="mx-auto mt-10 grid max-w-2xl gap-4 sm:grid-cols-3">
          {[
            { icon: Timer, title: t.featureRealTiming, body: t.featureRealTimingBody },
            { icon: TrendingUp, title: t.featureTrackProgress, body: t.featureTrackProgressBody },
            { icon: ShieldCheck, title: t.featureOneTime, body: t.featureOneTimeBody },
          ].map((f) => (
            <div key={f.title} className="rounded-xl border border-border/70 bg-card p-4 text-center">
              <div className="mx-auto flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <f.icon className="size-4" />
              </div>
              <p className="mt-2.5 text-sm font-semibold">{f.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
