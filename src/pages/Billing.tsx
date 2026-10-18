import { useQuery, useAction } from "convex/react";
import { motion } from "framer-motion";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/hooks/use-access";
import { useI18n, formatDZD, interpolate } from "@/i18n/i18n";
import { AppShell, PageTitle } from "@/components/AppShell";
import { EmptyState, ReceiptArt } from "@/components/Illustrations";
import { CheckCircle2, CreditCard, Download, History, Loader2, Sparkles } from "lucide-react";
import { printReceipt } from "@/lib/receipt";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";

export default function Billing() {
  const access = useAccess();
  const { t, locale } = useI18n();
  const payments = useQuery(api.quality.listMyPayments);
  const fulfill = useAction(api.payments.verifyLatestPendingCheckout);
  const [searchParams, setSearchParams] = useSearchParams();
  const paid = searchParams.get("paid") === "1";
  const [fulfilling, setFulfilling] = useState(false);
  const [fulfilled, setFulfilled] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Success return: verify the buyer's latest pending checkout server-side,
  // then grant access. Safety net for when the webhook hasn't landed yet.
  useEffect(() => {
    if (!paid || fulfilled || fulfilling) return;
    setFulfilling(true);
    fulfill({})
      .then(() => {
        setFulfilled(true);
        // Clean the query string so refresh doesn't re-trigger.
        setSearchParams({}, { replace: true });
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Verification failed.");
        setFulfilling(false);
      });
  }, [paid, fulfilled, fulfilling, fulfill, setSearchParams]);

  const hasActivePass = access.hasAccess;
  const history = payments ?? [];

  const formatDate = (ms: number | null) => {
    if (!ms) return "—";
    return new Date(ms).toLocaleDateString(locale, {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  };

  const receipt = (p: (typeof history)[number]) =>
    printReceipt({
      receiptNo: p.chargilyPaymentId ?? p.chargilyCheckoutId ?? p._id,
      paidOn: formatDate(p.paidAt),
      amount: formatDZD(p.amountPaid, locale),
      seats: p.seats ?? 1,
      item: p.yearTitle ? `${t.yearPassItem} · ${p.yearTitle}` : t.semesterPassItem,
      student: access.name ?? "—",
      email: access.email ?? "—",
      accessUntil: formatDate(p.accessUntil),
      status: p.status === "paid" ? t.paid : t.pending,
      labels: {
        title: t.receiptTitle,
        receiptNo: t.receiptNo,
        paidOn: t.paidOn,
        item: t.semesterPassItem,
        seats: t.seats,
        amount: t.receiptAmount,
        status: t.receiptStatus,
        student: t.receiptStudent,
        email: t.receiptEmail,
        accessUntil: t.receiptAccessUntil,
        thanks: t.receiptThanks,
      },
    });

  return (
    <AppShell
      width="max-w-3xl"
      crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.yourPass }]}
    >
      {/* Animated gradient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      {/* Success banner */}
      {paid && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <Card className="card-lift border-chart-2/40 bg-chart-2/5 py-0">
            <CardContent className="flex items-start gap-3 py-5">
              {fulfilling ? (
                <Loader2 className="mt-0.5 size-5 animate-spin text-chart-2" />
              ) : (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-chart-2" />
              )}
              <div>
                <p className="font-bold">
                  {fulfilling
                    ? t.confirmingPayment
                    : fulfilled
                      ? t.paymentConfirmed
                      : t.paymentThanks}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {fulfilled ? t.paymentConfirmedBody : t.paymentThanksBody}
                </p>
                {error && (
                  <p className="mt-1 text-sm text-destructive">
                    {error === "Verification failed." ? t.verificationFailed : error}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Pass status */}
      <div className={paid ? "mt-6" : ""}>
        <Card className="card-lift relative overflow-hidden py-0">
          <CardContent className="relative flex flex-wrap items-center justify-between gap-4 py-6">
            <div className="flex items-center gap-3.5">
              <span className="flex size-12 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <CreditCard className="size-5" />
              </span>
              <div>
                <h2 className="font-bold">{t.semesterPassCard}</h2>
                <p className="text-sm text-muted-foreground">
                  {hasActivePass
                    ? `${t.activeThrough} ${formatDate(access.accessUntil)}`
                    : t.noActivePassCard}
                </p>
              </div>
            </div>
            {hasActivePass ? (
              <Badge className="gap-1.5 bg-chart-2/15 text-chart-2 hover:bg-chart-2/15">
                <Sparkles className="size-3" />
                {t.passActiveShort}
              </Badge>
            ) : (
              <Button asChild>
                <Link to="/pricing">{t.buyPass}</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      {hasActivePass && (
        <div className="mt-4 rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-sm">
          <p className="font-semibold text-foreground">{t.yourYears}</p>
          {access.hasAllYears ? (
            <p className="mt-0.5 text-muted-foreground">{t.unlimitedAccessNote}</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {access.passes.map((p) => (
                <li key={p.yearId} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate font-medium">{p.yearTitle}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {t.validThrough} {formatDate(p.accessUntil)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Button asChild variant="outline" className="mt-3 h-9 w-full gap-2">
            <Link to="/pricing">
              <Sparkles className="size-3.5" />
              {t.addAnotherYear}
            </Link>
          </Button>
        </div>
      )}

      {/* Payment history */}
      <section className="mt-10">
        <PageTitle icon={<History className="size-5" />} title={t.paymentHistory} />
        {payments === undefined ? (
          <div className="mt-4 space-y-2.5">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : history.length === 0 ? (
          <div className="mt-5">
            <EmptyState
              compact
              art={<ReceiptArt className="w-full" />}
              title={t.noPaymentsYet}
              body={t.noPaymentsBody}
              action={
                <Button asChild className="gap-2">
                  <Link to="/pricing">
                    <Sparkles className="size-4" />
                    {t.buyPass}
                  </Link>
                </Button>
              }
            />
          </div>
        ) : (
          <div className="mt-5 space-y-2.5">
            {history.map((p) => (
              <Card key={p._id} className="card-lift py-0">
                <CardContent className="flex items-center justify-between py-4">
                  <div>
                    <p className="text-sm font-bold">
                      {formatDZD(p.amountPaid, locale)} ·{" "}
                      {p.yearTitle ? `${t.yearPassItem} · ${p.yearTitle}` : t.semesterPassItem}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatDate(p.paidAt)}
                      {p.seats && p.seats > 1 ? ` · ${interpolate(t.seatsLabel, { n: p.seats })}` : ""}
                      {` · ${t.validThrough} ${formatDate(p.accessUntil)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground"
                      title={t.downloadReceipt}
                      aria-label={t.downloadReceipt}
                      onClick={() => receipt(p)}
                    >
                      <Download className="size-4" />
                    </Button>
                    <Badge
                      variant="outline"
                      className={
                        p.status === "paid"
                          ? "border-chart-2/30 bg-chart-2/10 text-chart-2"
                          : "border-border bg-muted text-muted-foreground"
                      }
                    >
                      {p.status === "paid" ? t.paid : t.pending}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Separator className="my-8" />
      <p className="text-center text-xs text-muted-foreground">{t.billingSupport}</p>
    </AppShell>
  );
}
