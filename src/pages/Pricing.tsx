import { useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { useAccess } from "@/hooks/use-access";
import logo from "@/assets/logo.svg";
import { Check, Loader2, Lock, ShieldCheck, Sparkles, Timer, TrendingUp } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

const PERKS = [
  "Every exam in the bank, all semester",
  "Real exam timer with auto-submit",
  "Unlimited attempts and instant grading",
  "Full answer review with explanations",
  "Score tracking across all your attempts",
];

export default function Pricing() {
  const { user } = useAuth();
  const access = useAccess();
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
      setError(err instanceof Error ? err.message : "Checkout failed. Please try again.");
      setBuying(false);
    }
  };

  const formatDate = (ms: number) =>
    new Date(ms).toLocaleDateString(undefined, {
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
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard">Dashboard</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6">
        <div className="text-center">
          <Badge variant="outline" className="gap-1.5 border-primary/25 bg-primary/5 px-3 py-1 text-primary">
            <Sparkles className="size-3.5" />
            One payment, one semester
          </Badge>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight">Semester Pass</h1>
          <p className="mx-auto mt-3 max-w-lg text-muted-foreground">
            Pay once and practice every exam in the bank for the entire semester.
            No subscriptions to manage.
          </p>
        </div>

        <Card className="card-soft mx-auto mt-10 max-w-md py-0">
          <CardContent className="py-8 text-center">
            <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              All-access pass
            </p>
            <div className="mt-3 flex items-end justify-center gap-1">
              <span className="text-6xl font-extrabold tracking-tight">350 DZD</span>
              <span className="mb-2 text-muted-foreground">/ semester</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              ~150 days of access from the moment you pay
            </p>

            <ul className="mx-auto mt-7 max-w-xs space-y-2.5 text-left">
              {PERKS.map((perk) => (
                <li key={perk} className="flex items-start gap-2.5 text-sm">
                  <Check className="mt-0.5 size-4 shrink-0 text-chart-2" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>

            {access.hasAccess ? (
              <div className="mt-8 space-y-3">
                <div className="rounded-xl border border-chart-2/30 bg-chart-2/10 px-4 py-3 text-sm">
                  <p className="font-semibold text-chart-2">Pass active</p>
                  <p className="mt-0.5 text-muted-foreground">
                    Valid through{" "}
                    {access.accessUntil ? formatDate(access.accessUntil) : "—"}
                  </p>
                </div>
                <Button asChild className="w-full">
                  <Link to="/dashboard">Go to exams</Link>
                </Button>
              </div>
            ) : (
              <div className="mt-8 space-y-3">
                <Button onClick={buy} disabled={buying} className="w-full gap-2" size="lg">
                  {buying ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Starting checkout…
                    </>
                  ) : (
                    <>
                      <Lock className="size-4" />
                      Buy semester pass — 350 DZD
                    </>
                  )}
                </Button>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <p className="text-xs text-muted-foreground">
                  Pay securely with your CIB or Edahabia card (Baridi Mob).
                  Access unlocks automatically after payment.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="mx-auto mt-10 grid max-w-2xl gap-4 sm:grid-cols-3">
          {[
            { icon: Timer, title: "Real exam timing", body: "Every attempt runs against the clock." },
            { icon: TrendingUp, title: "Track progress", body: "Scores and review for every attempt." },
            { icon: ShieldCheck, title: "One-time payment", body: "No auto-renewals, no hidden fees." },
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
