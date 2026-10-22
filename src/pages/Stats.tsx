import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { AppShell, PageTitle } from "@/components/AppShell";
import { StudentStatsView } from "@/components/StatsPanels";
import { useI18n } from "@/i18n/i18n";
import { Skeleton } from "@/components/ui/skeleton";

/** The student's own stats dashboard — wired to /stats. */
export default function Stats() {
  const { t } = useI18n();
  const data = useQuery(api.stats.getMyStats);

  return (
    <AppShell>
      <PageTitle title={t.myStats} />
      {data === undefined ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
      ) : (
        <StudentStatsView data={data ?? undefined} />
      )}
    </AppShell>
  );
}
