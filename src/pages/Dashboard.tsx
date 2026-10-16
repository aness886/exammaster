import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AppShell, PageTitle } from "@/components/AppShell";
import { AnswerSheetArt, EmptyShelfArt, EmptyState } from "@/components/Illustrations";
import { useI18n, interpolate } from "@/i18n/i18n";
import { useAuth } from "@/hooks/use-auth";
import { useAccess } from "@/hooks/use-access";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  CircleX,
  GraduationCap,
  Lock,
  Plus,
} from "lucide-react";
import {
  BookmarkIcon,
  CardsIcon,
  TargetIcon,
  TrophyIcon,
} from "@/components/icons";

/**
 * The signed-in home screen: every university year with its lock state, each
 * leading into /year/:yearId and from there into /module/:moduleId.
 */
export default function Dashboard() {
  const { t, locale } = useI18n();
  const { isAdmin } = useAccess();
  const { user } = useAuth();
  const years = useQuery(api.quality.listYears);
  const attempts = useQuery(api.quality.listMyAttempts);
  const createYear = useMutation(api.quality.createYear);

  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  const submitAdd = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      await createYear({ title: title.trim() });
      toast.success(t.yearAdded);
      setTitle("");
      setAddOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const addYearButton = (
    <Button size="sm" className="gap-2" onClick={() => setAddOpen(true)}>
      <Plus className="size-4" />
      {t.addYear}
    </Button>
  );

  const firstName = user?.name?.trim().split(/\s+/)[0] || t.guest;
  const lastAttempt = attempts?.[0];
  const continueTo = lastAttempt
    ? lastAttempt.examId
      ? `/exam/${lastAttempt.examId}`
      : "/concours"
    : null;

  const quickActions = [
    { to: "/flashcards", label: t.flashcards, icon: CardsIcon, tone: "text-primary" },
    { to: "/missed", label: t.missedNav, icon: TargetIcon, tone: "text-chart-3" },
    { to: "/bookmarks", label: t.bookmarks, icon: BookmarkIcon, tone: "text-chart-4" },
    { to: "/concours", label: t.concoursNav, icon: TrophyIcon, tone: "text-chart-2" },
  ];

  return (
    <AppShell width="max-w-5xl" crumbs={[{ label: t.dashboardShort }]}>
      {/* personalized welcome + continue learning */}
      <section className="surface-premium flex items-center gap-5 p-5 sm:p-6">
        <AnswerSheetArt className="hidden w-24 shrink-0 sm:block" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            {interpolate(t.dashboardWelcome, { name: firstName })}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t.dashboardMotivation}</p>
          {continueTo && (
            <Button asChild className="mt-4 gap-2">
              <Link to={continueTo}>
                {t.continueLearning}
                <ArrowRight className="size-4 rtl:rotate-180" />
              </Link>
            </Button>
          )}
        </div>
      </section>

      <PageTitle
        icon={<GraduationCap className="size-5" />}
        title={t.yearsTitle}
        subtitle={t.pickYear}
        actions={isAdmin ? addYearButton : null}
      />

      {years === undefined ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={t.loading}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : !years || years.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            art={<EmptyShelfArt className="w-full" />}
            title={t.emptyYearsTitle}
            body={t.noYearsYet}
            action={isAdmin ? addYearButton : undefined}
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {years.map((y) => {
            const locked = y.locked && !isAdmin;
            return (
              <Link key={y._id} to={`/year/${y._id}`} className="group block h-full">
                <Card className="card-lift h-full">
                  <CardContent className="flex h-full flex-col gap-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-base font-semibold leading-snug transition-colors group-hover:text-primary">
                        {y.title}
                      </h2>
                      {locked ? (
                        <Lock className="size-4 shrink-0 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {interpolate(t.modulesCount, { n: y.moduleCount })}
                    </p>
                    {locked && (
                      <Badge variant="outline" className="w-fit text-xs">
                        {t.yearLocked}
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {/* quick actions */}
      <section aria-label={t.quickActions} className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {t.quickActions}
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {quickActions.map((a) => (
            <Link key={a.to} to={a.to} className="group block">
              <div className="card-lift flex items-center gap-3 p-4">
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl border border-foreground/10 bg-muted/50 ${a.tone}`}>
                  <a.icon className="size-5" />
                </span>
                <span className="truncate text-sm font-semibold transition-colors group-hover:text-primary">
                  {a.label}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* recent activity */}
      <section aria-label={t.recentActivity} className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {t.recentActivity}
        </h2>
        {attempts === undefined ? (
          <div className="mt-3 space-y-2" aria-label={t.loading}>
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : attempts.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{t.noRecentActivity}</p>
        ) : (
          <ol className="mt-3 space-y-2">
            {attempts.slice(0, 5).map((a) => {
              const score = a.score ?? 0;
              const passed = score >= 10; // scores are on the /20 scale
              return (
                <li key={a._id}>
                  <Link
                    to={`/result/${a._id}`}
                    aria-label={t.viewResult}
                    className="group flex items-center gap-3 rounded-xl border border-border/60 bg-card/60 p-3 transition-colors hover:border-primary/40"
                  >
                    {passed ? (
                      <CheckCircle2 className="size-5 shrink-0 text-chart-2" />
                    ) : (
                      <CircleX className="size-5 shrink-0 text-destructive" />
                    )}
                    <span className="font-display text-lg font-semibold tabular-nums">
                      {score}
                      <span className="text-sm text-muted-foreground">/20</span>
                    </span>
                    <span className="ms-auto text-xs text-muted-foreground">
                      {a.submittedAt
                        ? new Date(a.submittedAt).toLocaleDateString(locale, {
                            day: "numeric",
                            month: "short",
                          })
                        : ""}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.addYear}</DialogTitle>
            <DialogDescription>{t.addYearBody}</DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t.itemNamePlaceholder}
            onKeyDown={(e) => {
              if (e.key === "Enter") void submitAdd();
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              {t.cancel}
            </Button>
            <Button disabled={!title.trim() || saving} onClick={() => void submitAdd()}>
              {t.create}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
