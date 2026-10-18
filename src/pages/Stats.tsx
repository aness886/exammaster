import { useQuery } from "convex/react";
import { Link } from "react-router";
import { ChartNoAxesCombined } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { AppShell, PageTitle } from "@/components/AppShell";
import { StudentStatsView } from "@/components/StatsPanels";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, EmptyShelfArt } from "@/components/Illustrations";
import { useI18n } from "@/i18n/i18n";

/**
 * "My stats" — the student's own statistics database: totals, score trend,
 * practice rhythm, per-paper and per-topic accuracy, confidence calibration
 * and the full attempt log.
 */
export default function Stats() {
  const { t } = useI18n();
  const stats = useQuery(api.stats.getMyStats);

  return (
    <AppShell
      width="max-w-5xl"
      crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.myStats }]}
    >
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>
      <PageTitle
        icon={<ChartNoAxesCombined className="size-5" />}
        title={t.myStats}
        subtitle={t.myStatsBody}
      />

      {stats === undefined ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      ) : stats === null ? (
        <EmptyState
          art={<EmptyShelfArt className="w-full" />}
          title={t.myStats}
          body={t.myStatsBody}
          action={
            <Button asChild>
              <Link to="/dashboard">{t.dashboardShort}</Link>
            </Button>
          }
        />
      ) : (
        <StudentStatsView data={stats} />
      )}
    </AppShell>
  );
}