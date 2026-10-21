import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AppShell, PageTitle, StatTile } from "@/components/AppShell";
import { CohortStatsView, StudentStatsView } from "@/components/StatsPanels";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { QuestionHealthPanel, ReportsPanel } from "@/components/AdminQualityPanels";
import { AdminArt, EmptyState } from "@/components/Illustrations";

import { PHARMACY_CURRICULUM } from '@/lib/pharmacyCurriculum';

/** Stable-title matching so repeated curriculum imports only add what is missing. */
function normalizeCurriculumTitle(value: string): string {
  return value.normalize('NFC').trim().toLowerCase();
}
import { useAccess } from "@/hooks/use-access";
import { useI18n, interpolate } from "@/i18n/i18n";
import {
  Activity,
  ChartNoAxesCombined,
  Crown,
  CreditCard,
  Flag,
  MonitorCog,
  RotateCcw,
  Sparkles,
  Trash2,
  TriangleAlert,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Link } from "react-router";

/**
 * Admin console: who is practising, who is struggling, who still needs a
 * pass, and who else can upload content.
 */
export default function Admin() {
  const { t, locale } = useI18n();
  const { isAdmin } = useAccess();
  const overview = useQuery(api.admin.getOverview, isAdmin ? {} : "skip");
  const progress = useQuery(api.admin.listStudentProgress, isAdmin ? {} : "skip");
  const admins = useQuery(api.admin.listAdmins, isAdmin ? {} : "skip");
  const grantPass = useMutation(api.admin.grantPass);
  const removeUser = useMutation(api.admin.removeUser);
  const years = useQuery(api.exams.listYears, isAdmin ? {} : "skip");
  const setAdminRole = useMutation(api.admin.setAdminRole);
  const setAdminTier = useMutation(api.admin.setAdminTier);
  const claimAdmin = useMutation(api.admin.claimAdmin);
  const [tab, setTab] = useState<"students" | "revenue" | "stats" | "quality" | "trash">(
    "students",
  );
  const openReports = useQuery(api.quality.listOpenReports, isAdmin ? {} : "skip");
  const cohort = useQuery(api.stats.getPlatformStats, isAdmin ? {} : "skip");
  const [drillUser, setDrillUser] = useState<Id<"users"> | null>(null);
  const drill = useQuery(
    api.stats.getStudentStats,
    isAdmin && drillUser ? { userId: drillUser } : "skip",
  );
  const revenue = useQuery(
    api.gamification.getRevenueAnalytics,
    isAdmin ? { days: 30 } : "skip",
  );
  const pricingTiers = useQuery(api.payments.getPricingTiers);
  const savePricing = useMutation(api.admin.updatePricing);
  const [priceDraft, setPriceDraft] = useState<{ single: string; units: string[] } | null>(null);
  const [savingPrices, setSavingPrices] = useState(false);
  const trashedExams = useQuery(
    api.exams.listTrashedExams,
    isAdmin ? {} : "skip",
  );
  const trashedQuestions = useQuery(
    api.quality.listTrashedQuestions,
    isAdmin ? {} : "skip",
  );
  const restoreExam = useMutation(api.exams.restoreExam);
  const removeExam = useMutation(api.exams.removeExam);
  const restoreQuestion = useMutation(api.exams.restoreQuestion);
  const purgeQuestion = useMutation(api.exams.purgeQuestion);

  const [search, setSearch] = useState("");
  const [grantFor, setGrantFor] = useState<{ _id: Id<"users">; email: string } | null>(null);
  const [days, setDays] = useState(90);
  // Which year the grant covers; ALL = every year (manual comp).
  const ALL_YEARS = "all";
  const [grantYearId, setGrantYearId] = useState<string>(ALL_YEARS);
  const [removeFor, setRemoveFor] = useState<{ _id: Id<"users">; email: string } | null>(null);
  const [purgeId, setPurgeId] = useState<Id<"exams"> | null>(null);
  const [claiming, setClaiming] = useState(false);
  const contentYears = useQuery(api.quality.listYears, isAdmin ? {} : 'skip');
  const createContentYear = useMutation(api.quality.createYear);
  const createContentModule = useMutation(api.quality.createModule);
  const [importingCurriculum, setImportingCurriculum] = useState(false);
  const [curriculumResult, setCurriculumResult] = useState<string | null>(null);
  const removeContentYear = useMutation(api.quality.removeYear);
  const [deleteYearFor, setDeleteYearFor] = useState<string | null>(null);

  if (!isAdmin) {
    return (
      <AppShell width="w-full">
        <EmptyState
          art={<AdminArt className="w-full" />}
          title={t.noAdminYet}
          body={t.noAdminBody}
          action={
            <div className="flex flex-col items-center gap-3">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  disabled={claiming}
                  onClick={async () => {
                    setClaiming(true);
                    try {
                      await claimAdmin({});
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : String(e));
                    } finally {
                      setClaiming(false);
                    }
                  }}
                >
                  <Crown className="size-4" />
                  {claiming ? t.loading : t.claimAdmin}
                </Button>
                <Button asChild variant="outline">
                  <Link to="/dashboard">{t.dashboardShort}</Link>
                </Button>
              </div>
              <p className="max-w-sm text-xs text-muted-foreground">{t.claimAdminHint}</p>
            </div>
          }
        />
      </AppShell>
    );
  }

  const importCurriculum = async () => {
    if (importingCurriculum) return;
    setImportingCurriculum(true);
    setCurriculumResult(null);
    try {
      const existingYears = contentYears ?? [];
      let createdYears = 0;
      let createdModules = 0;
      for (const entry of PHARMACY_CURRICULUM) {
        const key = normalizeCurriculumTitle(entry.year);
        const existingYear = existingYears.find((candidate) => normalizeCurriculumTitle(candidate.title) === key);
        let yearId: Id<'years'> | undefined = existingYear?._id;
        let modules = existingYear?.modules ?? [];
        if (yearId === undefined) {
          yearId = await createContentYear({ title: entry.year });
          createdYears += 1;
          modules = [];
        }
        for (const title of entry.modules) {
          const moduleKey = normalizeCurriculumTitle(title);
          const exists = modules.some((module) => normalizeCurriculumTitle(module.title) === moduleKey);
          if (!exists) {
            await createContentModule({ yearId, title });
            createdModules += 1;
          }
        }
      }
      const message = interpolate(t.curriculumImported, { years: createdYears, modules: createdModules });
      setCurriculumResult(message);
      toast.success(message);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setImportingCurriculum(false);
    }
  };

  const rows = (progress ?? []).filter((s) =>
    s.email.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const fmtDate = (ms: number | null) =>
    ms ? new Date(ms).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) : "—";

  // Draft-or-live pricing values; the save handler and the inputs share it.
  const priceReady =
    priceDraft ??
    (pricingTiers
      ? {
          single: String(pricingTiers.yearPrice),
          units: pricingTiers.tiers.map((t) => String(t.unit)),
        }
      : null);

  const savePrices = async () => {
    if (!priceReady || !pricingTiers || savingPrices) return;
    setSavingPrices(true);
    try {
      await savePricing({
        yearPrice: Math.round(Number(priceReady.single)),
        tiers: pricingTiers.tiers.map((tier, i) => ({
          minSeats: tier.minSeats,
          unit: priceReady.units[i] != null ? Math.round(Number(priceReady.units[i])) : tier.unit,
        })),
      });
      toast.success(t.settingsSaved);
      setPriceDraft(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingPrices(false);
    }
  };

  return (
    <AppShell width="w-full" crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.adminConsole }]}>
      {/* Animated gradient orbs */}
      

      <PageTitle
        icon={<MonitorCog className="size-5" />}
        title={t.adminConsole}
        subtitle={t.adminConsoleBody}
      />

      {/* ----------------------------------------------------------- tabs */}
      <div className="surface-premium mt-6 flex gap-1 overflow-x-auto rounded-2xl border border-border/60 p-1">
        {(
          [
            ["students", t.studentProgress, Users],
            ["revenue", t.revenueTab, CreditCard],
            ["stats", t.statsTab, ChartNoAxesCombined],
            ["quality", t.qualityTab, Flag],
            ["trash", t.trashTab, Trash2],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={
              tab === key
                ? "flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-card px-3 py-2 text-sm font-bold text-primary shadow-sm transition-all"
                : "flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            }
          >
            <Icon className="size-4" />
            {label}
            {key === "quality" && (openReports?.length ?? 0) > 0 && (
              <span className="bg-destructive/15 px-1.5 text-[10px] font-bold text-destructive">
                {openReports?.length}
              </span>
            )}
            {key === "trash" && (trashedExams?.length ?? 0) + (trashedQuestions?.length ?? 0) > 0 && (
              <span className="bg-destructive/15 px-1.5 text-[10px] font-bold text-destructive">
                {(trashedExams?.length ?? 0) + (trashedQuestions?.length ?? 0)}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ------------------------------------------------------- overview */}
      {tab !== "trash" && tab !== "quality" && (
      <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          icon={<Users className="size-5" />}
          label={t.statStudents}
          value={overview?.studentCount ?? "—"}
          tone="primary"
        />
        <StatTile
          icon={<Activity className="size-5" />}
          label={t.statAttempts}
          value={overview?.attemptCount ?? "—"}
          tone="green"
        />
        <StatTile
          icon={<Sparkles className="size-5" />}
          label={t.activePasses}
          value={overview?.activePasses ?? "—"}
          tone="amber"
        />
        <StatTile
          icon={<TrendingUp className="size-5" />}
          label={t.statRevenue}
          value={overview ? `${overview.revenueDzd} DZD` : "—"}
          tone="violet"
        />
      </div>
      )}

      {tab === "revenue" && (
        <section className="mt-8">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <StatTile
              icon={<CreditCard className="size-5" />}
              label={t.revenueTotal}
              value={revenue ? `${revenue.totalRevenue} DZD` : "—"}
              tone="violet"
            />
            <StatTile
              icon={<TrendingUp className="size-5" />}
              label={t.revenueAvgTicket}
              value={revenue ? `${revenue.avgTicket} DZD` : "—"}
              tone="primary"
            />
            <StatTile
              icon={<Users className="size-5" />}
              label={t.revenueSignups}
              value={revenue?.signups ?? "—"}
              tone="green"
            />
            <StatTile
              icon={<Crown className="size-5" />}
              label={t.revenuePayers}
              value={revenue?.payers ?? "—"}
              tone="amber"
            />
            <StatTile
              icon={<Activity className="size-5" />}
              label={t.revenueConversion}
              value={revenue ? `${revenue.conversionPct}%` : "—"}
              tone="green"
            />
            <StatTile
              icon={<Sparkles className="size-5" />}
              label={t.revenueActive}
              value={revenue?.activeAttempts7d ?? "—"}
              tone="primary"
            />
          </div>

          <Card className="surface-premium mt-5 rounded-2xl border border-border/60 py-0">
            <CardContent className="py-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold">{t.revenueDaily}</p>
                <p className="text-xs text-muted-foreground">
                  {interpolate(t.revenueRange, { n: 30 })} · {revenue?.paymentCount ?? 0}{" "}
                  {t.revenuePayments}
                </p>
              </div>
              {revenue && revenue.daily.length > 0 ? (
                <div className="mt-4 h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={revenue.daily} margin={{ top: 4, right: 4, bottom: 0, left: -18 }}>
                      <defs>
                        <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.45} />
                          <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10 }}
                        stroke="var(--muted-foreground)"
                        interval="preserveStartEnd"
                        minTickGap={18}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        stroke="var(--muted-foreground)"
                        width={44}
                        tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                      />
                      <Tooltip
                        contentStyle={{
                          fontSize: 12,
                          borderRadius: 12,
                          border: "1px solid var(--border)",
                          background: "var(--card)",
                          color: "var(--card-foreground)",
                        }}
                        formatter={(v: number | string) => [`${v} DZD`, t.revenueTotal]}
                      />
                      <Area
                        type="monotone"
                        dataKey="amount"
                        stroke="var(--primary)"
                        strokeWidth={2}
                        fill="url(#revFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : revenue ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  {t.revenueEmpty}
                </p>
              ) : (
                <div className="space-y-2 py-10" aria-busy="true" aria-live="polite">
                  <span className="sr-only">{t.loading}</span>
                  <Skeleton className="h-40 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="surface-premium mt-5 rounded-2xl border border-border/60 py-0">
            <CardContent className="py-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold">{t.passPricing}</p>
                  <p className="text-xs text-muted-foreground">{t.passPricingBody}</p>
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <label className="text-sm font-semibold" htmlFor="price-single">
                    {t.passSinglePrice}
                  </label>
                  <Input
                    id="price-single"
                    type="number"
                    min={1}
                    step={1}
                    className="h-10 w-full"
                    value={priceReady?.single ?? ""}
                    disabled={!priceReady || savingPrices}
                    onChange={(e) =>
                      setPriceDraft({
                        single: e.target.value,
                        units: priceReady?.units ?? [],
                      })
                    }
                  />
                </div>
                {(pricingTiers?.tiers ?? []).map((tier, i) => (
                  <div key={tier.minSeats} className="grid gap-1.5">
                    <label className="text-sm font-semibold" htmlFor={`price-tier-${i}`}>
                      {interpolate(t.seatsLabel, { n: tier.minSeats })}
                    </label>
                    <Input
                      id={`price-tier-${i}`}
                      type="number"
                      min={1}
                      step={1}
                      className="h-10 w-full"
                      value={priceReady?.units[i] ?? ""}
                      disabled={!priceReady || savingPrices}
                      onChange={(e) =>
                        setPriceDraft({
                          single: priceReady?.single ?? "",
                          units: (priceReady?.units ?? []).map((u, j) =>
                            j === i ? e.target.value : u,
                          ),
                        })
                      }
                    />
                  </div>
                ))}
              </div>
              <Button
                className="mt-4"
                disabled={!priceReady || savingPrices}
                onClick={() => {
                  void savePrices();
                }}
              >
                {t.savePrices}
              </Button>
            </CardContent>
          </Card>
        </section>
      )}

      {tab === "stats" && (
        <section className="mt-8">
          {cohort === undefined ? (
            <div className="space-y-2 py-16" aria-busy="true" aria-live="polite">
              <span className="sr-only">{t.loading}</span>
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : (
            <CohortStatsView
              data={cohort}
              onSelectStudent={(id) => setDrillUser(id as Id<"users">)}
            />
          )}
        </section>
      )}

      {tab === "quality" && (
        <section className="mt-8 space-y-8">
          <div>
            <PageTitle
              icon={<Sparkles className='size-5' />}
              title={t.importCurriculum}
              subtitle={t.importCurriculumBody}
              actions={
                <Button
                  disabled={importingCurriculum ? true : contentYears === undefined}
                  onClick={() => {
                    void importCurriculum();
                  }}
                >
                  {importingCurriculum ? t.loading : t.importCurriculum}
                </Button>
              }
            />
            {curriculumResult ? (
              <p className='mt-2 text-sm text-muted-foreground'>{curriculumResult}</p>
            ) : null}
            {(contentYears ?? []).length > 0 ? (
              <div className='mt-3 space-y-2'>
                <p className='text-xs font-semibold uppercase tracking-wide text-muted-foreground'>{t.manageYearsTitle}</p>
                {(contentYears ?? []).map((y) => (
                  <div key={y._id} className='flex items-center justify-between gap-3 rounded-xl border border-border/60 px-3 py-2'>
                    <p className='min-w-0 flex-1 truncate text-sm font-medium'>{y.title}</p>
                    <Button
                      variant='ghost'
                      size='sm'
                      className='shrink-0 gap-1.5 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive'
                      onClick={() => setDeleteYearFor(y._id)}
                    >
                      <Trash2 className='size-3.5' />
                      {t.delete}
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
          <div>
            <PageTitle icon={<TriangleAlert className="size-5" />} title={t.healthTitle} />
            <div className="mt-4">
              <QuestionHealthPanel />
            </div>
          </div>
          <div>
            <PageTitle icon={<Flag className="size-5" />} title={t.reportsTitle} />
            <div className="mt-4">
              <ReportsPanel />
            </div>
          </div>
        </section>
      )}

      {tab === "trash" && (
        <section className="mt-8 space-y-8">
          <div>
            <PageTitle icon={<Trash2 className="size-5" />} title={t.trashExams} />
            <div className="mt-4 space-y-2.5">
              {(trashedExams ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.trashEmpty}</p>
              ) : (
                (trashedExams ?? []).map((e) => (
                  <Card key={e._id} className="card-lift py-0">
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{e.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {e.questionCount} {t.questionsCount.toLowerCase().replace("{n}", "")} ·{" "}
                          {interpolate(t.trashedOn, {
                            date: new Date(e.deletedAt ?? 0).toLocaleDateString(locale, {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            }),
                          })}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 text-xs"
                          onClick={async () => {
                            await restoreExam({ examId: e._id });
                            toast.success(t.trashRestored);
                          }}
                        >
                          <RotateCcw className="size-3.5" />
                          {t.restore}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="gap-1.5 text-xs text-destructive hover:bg-destructive/10"
                          onClick={() => setPurgeId(e._id)}
                        >
                          {t.deleteForever}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>

          <div>
            <PageTitle icon={<Trash2 className="size-5" />} title={t.trashQuestions} />
            <div className="mt-4 space-y-2">
              {(trashedQuestions ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.trashEmpty}</p>
              ) : (
                (trashedQuestions ?? []).map((q) => (
                  <div
                    key={q._id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm">{q.prompt}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t.trashTo} {q.examTitle} ·{" "}
                        {interpolate(t.trashedOn, {
                          date: new Date(q.deletedAt).toLocaleDateString(locale, {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          }),
                        })}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-xs"
                        onClick={async () => {
                          await restoreQuestion({ questionId: q._id });
                          toast.success(t.trashRestored);
                        }}
                      >
                        <RotateCcw className="size-3.5" />
                        {t.restore}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1.5 text-xs text-destructive hover:bg-destructive/10"
                        onClick={async () => {
                          await purgeQuestion({ questionId: q._id });
                          toast.success(t.trashPurged);
                        }}
                      >
                        {t.deleteForever}
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {tab === "students" && (
      <>
      {/* ---------------------------------------------------------- admins */}
      <section className="mt-9">
        <PageTitle icon={<Crown className="size-5" />} title={t.admins} subtitle={t.adminsBody} />
        <div className="mt-4 flex flex-wrap gap-2">
          {(admins ?? []).map((a) => (
            <div
              key={a._id}
              className="flex items-center gap-2 rounded-xl border border-border/70 bg-card px-3 py-2"
            >
              <span className="flex size-7 items-center justify-center rounded-md bg-primary text-[11px] font-bold text-primary-foreground">
                {(a.email ?? "?").slice(0, 1).toUpperCase()}
              </span>
              <span className="text-sm">{a.email}</span>
              {/* Owner / editor / viewer */}
              <Select
                value={a.tier}
                onValueChange={async (v: string) => {
                  try {
                    await setAdminTier({
                      userId: a._id,
                      tier: v as "owner" | "editor" | "viewer",
                    });
                    toast.success(t.settingsSaved);
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : String(e));
                  }
                }}
              >
                <SelectTrigger className="h-7 w-32 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="owner">{t.tierOwner}</SelectItem>
                  <SelectItem value="editor">{t.tierEditor}</SelectItem>
                  <SelectItem value="viewer">{t.tierViewer}</SelectItem>
                </SelectContent>
              </Select>
              {(admins ?? []).length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                  onClick={async () => {
                    try {
                      await setAdminRole({ userId: a._id, isAdmin: false });
                      toast.success(t.settingsSaved);
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : String(e));
                    }
                  }}
                >
                  {t.removeAdmin}
                </Button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ student progress */}
      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <PageTitle icon={<Users className="size-5" />} title={t.studentProgress} />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchHint}
            className="h-9 w-full sm:w-64"
          />
        </div>

        <div className="mt-5 space-y-2.5">
          {progress === undefined ? (
            <p className="text-sm text-muted-foreground">{t.loading}</p>
          ) : rows.length === 0 ? (
            <EmptyState compact title={t.noStudents} body={t.adminHint} />
          ) : (
            rows.map((s) => (
              <Card key={s._id} className="card-lift py-0">
                <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex size-7 items-center justify-center rounded-md bg-muted text-[11px] font-bold text-muted-foreground">
                        {s.email.slice(0, 1).toUpperCase()}
                      </span>
                      <p className="truncate text-sm font-semibold">{s.email}</p>
                      {s.hasPass ? (
                        <Badge className="bg-chart-2/15 text-[10px] text-chart-2 hover:bg-chart-2/15">
                          {t.passActiveShort}
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-chart-3/40 bg-chart-3/10 text-[10px] text-chart-3"
                        >
                          {t.noPassShort}
                        </Badge>
                      )}
                      {s.attempts === 0 && s.hasPass && (
                        <Badge variant="outline" className="text-[10px]">
                          {t.notAttempted}
                        </Badge>
                      )}
                      {s.isGuest && (
                        <Badge
                          variant="outline"
                          className="border-muted-foreground/30 bg-muted text-[10px] text-muted-foreground"
                        >
                          {t.guest}
                        </Badge>
                      )}
                      {(s.passes ?? []).map((p) => (
                        <Badge
                          key={p.yearId}
                          variant="outline"
                          className="border-primary/30 bg-primary/10 text-[10px] text-primary"
                        >
                          {p.yearTitle}
                        </Badge>
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {s.attempts} {t.attemptsCompleted.toLowerCase()} · {t.avgScoreCol} {s.avgScore}% ·{" "}
                      {t.lastActive} {s.lastAt ? fmtDate(s.lastAt) : t.never}
                      {s.failures > 0 && ` · ${s.failures} ${t.failed.toLowerCase()}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-xs"
                      onClick={() => {
                          setGrantYearId(ALL_YEARS);
                          setGrantFor({ _id: s._id, email: s.email });
                        }}
                    >
                      {t.grantPass}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 text-xs"
                      onClick={async () => {
                        try {
                          await setAdminRole({ userId: s._id, isAdmin: true });
                          toast.success(t.settingsSaved);
                        } catch (e) {
                          toast.error(e instanceof Error ? e.message : String(e));
                        }
                      }}
                    >
                      <UserPlus className="size-3.5" />
                      {t.makeAdmin}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setRemoveFor({ _id: s._id, email: s.email })}
                      aria-label={interpolate(t.removeAccountFor, { email: s.email })}
                      title={t.removeAccount}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </section>

      </>
      )}

      {/* --------------------------------------------------- grant pass */}
      <Dialog open={!!grantFor} onOpenChange={(o) => !o && setGrantFor(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{grantFor?.email}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t.grantDaysHint}</p>
          {/* Which year the pass covers: students buy one year at a time. */}
          <div className="space-y-2">
            <label className="text-sm font-semibold" htmlFor="grant-year">
              {t.whichYear}
            </label>
            <Select value={grantYearId} onValueChange={setGrantYearId}>
              <SelectTrigger id="grant-year" className="h-10 w-full">
                <SelectValue placeholder={t.pickYear} />
              </SelectTrigger>
              <SelectContent>
                {(years ?? []).map((y) => (
                  <SelectItem key={y._id} value={y._id as string}>
                    {y.title}
                  </SelectItem>
                ))}
                <SelectItem value={ALL_YEARS}>{t.allYears}</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {grantYearId === ALL_YEARS ? t.allYearsHint : t.oneYearHint}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[7, 30, 90, 150].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setDays(n)}
                className={
                  days === n
                    ? "rounded-xl is-selected px-4 py-2.5 text-sm font-bold"
                    : "rounded-xl border border-border px-4 py-2.5 text-sm transition-colors hover:bg-accent/50"
                }
              >
                {n}
              </button>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGrantFor(null)}>
              {t.cancel}
            </Button>
            <Button
              onClick={async () => {
                if (!grantFor) return;
                try {
                  await grantPass({
                    userId: grantFor._id,
                    days,
                    yearId: grantYearId === ALL_YEARS ? undefined : (grantYearId as Id<"years">),
                  });
                  toast.success(t.settingsSaved);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : String(e));
                }
                setGrantFor(null);
              }}
            >
              {interpolate(t.daysOfAccess, { n: days })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ------------------------------------------- remove account confirm */}
      <AlertDialog open={!!removeFor} onOpenChange={(o) => !o && setRemoveFor(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.removeAccountTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {removeFor ? interpolate(t.removeAccountBody, { email: removeFor.email }) : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={async () => {
                if (!removeFor) return;
                try {
                  await removeUser({ userId: removeFor._id });
                  toast.success(t.accountRemoved);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : String(e));
                }
                setRemoveFor(null);
              }}
            >
              {t.removeAccount}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ------------------------------------- per-student stats drill-down */}
      <Dialog open={!!drillUser} onOpenChange={(o) => !o && setDrillUser(null)}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {drill?.user.name || drill?.user.email || t.statsViewRecord}
            </DialogTitle>
          </DialogHeader>
          {drill === undefined ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{t.loading}</p>
          ) : (
            <StudentStatsView data={drill ?? undefined} />
          )}
        </DialogContent>
      </Dialog>

      {/* ------------------------------------------------ purge exam confirm */}
      <AlertDialog open={!!purgeId} onOpenChange={(o) => !o && setPurgeId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteForeverTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.deleteForeverBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (purgeId) await removeExam({ examId: purgeId });
                setPurgeId(null);
                toast.success(t.trashPurged);
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t.deleteForever}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={deleteYearFor !== null} onOpenChange={(o) => { if (!o) setDeleteYearFor(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteYearQ}</AlertDialogTitle>
            <AlertDialogDescription>{t.deleteYearBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className='bg-destructive text-white hover:bg-destructive/90'
              onClick={async () => {
                if (deleteYearFor === null) return;
                try {
                  await removeContentYear({ yearId: deleteYearFor as Id<'years'> });
                  toast.success(t.yearDeleted);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : String(e));
                } finally {
                  setDeleteYearFor(null);
                }
              }}
            >
              {t.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
