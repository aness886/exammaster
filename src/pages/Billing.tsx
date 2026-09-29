import { useQuery, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useAccess } from "@/hooks/use-access";
import logo from "@/assets/logo.svg";
import { ArrowLeft, CheckCircle2, CreditCard, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";

function formatDate(ms: number | null) {
  if (!ms) return "—";
  return new Date(ms).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default function Billing() {
  const access = useAccess();
  const payments = useQuery(api.exams.listMyPayments);
  const fulfill = useAction(api.payments.verifyAndFulfillCheckout);
  const [searchParams, setSearchParams] = useSearchParams();
  const paid = searchParams.get("paid") === "1";
  const checkoutId = searchParams.get("checkout_id");
  const [fulfilling, setFulfilling] = useState(false);
  const [fulfilled, setFulfilled] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Success return: confirm with Stripe server-side, then grant access.
  // This is the fallback path when the webhook hasn't landed yet.
  useEffect(() => {
    if (!paid || !checkoutId || fulfilled || fulfilling) return;
    setFulfilling(true);
    fulfill({ chargilyCheckoutId: checkoutId })
      .then(() => {
        setFulfilled(true);
        // Clean the query string so refresh doesn't re-trigger.
        setSearchParams({}, { replace: true });
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Verification failed.");
        setFulfilling(false);
      });
  }, [paid, checkoutId, fulfilled, fulfilling, fulfill, setSearchParams]);

  const hasActivePass = access.hasAccess;
  const history = payments ?? [];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <img src={logo} alt="QuizHall" className="size-8 rounded-lg" />
            <span className="text-[17px] font-bold tracking-tight">QuizHall</span>
          </Link>
          <Button asChild variant="outline" size="sm" className="gap-2">
            <Link to="/dashboard">
              <ArrowLeft className="size-4" />
              Dashboard
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
        {/* Success banner */}
        {paid && (
          <Card className="mb-6 border-chart-2/40 bg-chart-2/5 py-0">
            <CardContent className="flex items-start gap-3 py-5">
              {fulfilling ? (
                <Loader2 className="mt-0.5 size-5 animate-spin text-chart-2" />
              ) : (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-chart-2" />
              )}
              <div>
                <p className="font-semibold">
                  {fulfilling
                    ? "Confirming your payment…"
                    : fulfilled
                      ? "Payment confirmed — your semester pass is active!"
                      : "Thanks! Your payment is being confirmed."}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {fulfilled
                    ? "Every exam in the bank is now unlocked for you."
                    : "This usually takes a few seconds."}
                </p>
                {error && <p className="mt-1 text-sm text-destructive">{error}</p>}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Pass status */}
        <Card className="card-soft py-0">
          <CardContent className="py-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <CreditCard className="size-5" />
                </div>
                <div>
                  <h2 className="font-semibold">Semester pass</h2>
                  <p className="text-sm text-muted-foreground">
                    {hasActivePass
                      ? `Active through ${formatDate(access.accessUntil)}`
                      : "No active pass"}
                  </p>
                </div>
              </div>
              {hasActivePass ? (
                <Badge className="bg-chart-2/15 text-chart-2 hover:bg-chart-2/15">Active</Badge>
              ) : (
                <Button asChild size="sm">
                  <Link to="/pricing">Buy pass</Link>
                </Button>
              )}
            </div>
            {hasActivePass && (
              <p className="mt-4 rounded-lg bg-muted/60 px-3.5 py-2.5 text-sm text-muted-foreground">
                You have unlimited access to every published exam, including new
                ones added during your semester.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Payment history */}
        <h3 className="mt-10 text-lg font-semibold tracking-tight">Payment history</h3>
        {payments === undefined ? (
          <p className="mt-4 text-sm text-muted-foreground">Loading…</p>
        ) : history.length === 0 ? (
          <Card className="mt-4 border-dashed bg-card/50 shadow-none">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No payments yet.
            </CardContent>
          </Card>
        ) : (
          <div className="mt-4 space-y-2.5">
            {history.map((p) => (
              <Card key={p._id} className="border-border/70 py-0">
                <CardContent className="flex items-center justify-between py-4">
                  <div>
                    <p className="text-sm font-semibold">
                      {new Intl.NumberFormat("fr-DZ", {
                        style: "currency",
                        currency: "DZD",
                        maximumFractionDigits: 0,
                      }).format(p.amountPaid / 100)}{" "}
                      · Semester pass
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(p.paidAt).toLocaleDateString(undefined, {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      p.status === "paid"
                        ? "border-chart-2/30 bg-chart-2/10 text-chart-2"
                        : "border-border bg-muted text-muted-foreground"
                    }
                  >
                    {p.status === "paid" ? "Paid" : "Pending"}
                  </Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Separator className="my-8" />
        <p className="text-center text-xs text-muted-foreground">
          Questions about a charge? Contact your course admin with the date and amount.
        </p>
      </main>
    </div>
  );
}
