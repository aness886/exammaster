import { useQuery } from "convex/react";
import { Link } from "react-router";
import { BarChart3 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { AppShell, PageTitle } from "@/components/AppShell";
import { StudentStatsView } from "@/components/StatsPanels";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/Illustrations";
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
      <PageTitle
        icon={<BarChart3 className="size-5" />}
        title={t.myStats}
        subtitle={t.myStatsBody}
      />

      {stats === undefined ? (
        <p className="py-16 text-center text-sm text-muted-foreground">{t.loading}</p>
      ) : stats === null ? (
        <EmptyState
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