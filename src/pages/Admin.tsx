import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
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
import { AppShell, PageTitle, StatTile } from "@/components/AppShell";
import { EmptyState } from "@/components/Illustrations";
import { useAccess } from "@/hooks/use-access";
import { useI18n, interpolate } from "@/i18n/i18n";
import {
  Activity,
  Crown,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { Link } from "react-router";

/**
 * Admin console: who is practising, who is struggling, who still needs a
 * pass, and who else can upload content.
 */
export default function Admin() {
  const { t, locale } = useI18n();
  const { isAdmin } = useAccess();
  const overview = useQuery(api.admin.getOverview);
  const progress = useQuery(api.admin.listStudentProgress);
  const admins = useQuery(api.admin.listAdmins);
  const grantPass = useMutation(api.admin.grantPass);
  const setAdminRole = useMutation(api.admin.setAdminRole);

  const [search, setSearch] = useState("");
  const [grantFor, setGrantFor] = useState<{ _id: Id<"users">; email: string } | null>(null);
  const [days, setDays] = useState(30);

  if (!isAdmin) {
    return (
      <AppShell width="max-w-4xl">
        <EmptyState
          title={t.admin}
          body={t.adminConsoleBody}
          action={
            <Button asChild>
              <Link to="/dashboard">{t.dashboardShort}</Link>
            </Button>
          }
        />
      </AppShell>
    );
  }

  const rows = (progress ?? []).filter((s) =>
    s.email.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const fmtDate = (ms: number | null) =>
    ms ? new Date(ms).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) : "—";

  return (
    <AppShell width="max-w-5xl" crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.adminConsole }]}>
      <PageTitle
        icon={<ShieldCheck className="size-5" />}
        title={t.adminConsole}
        subtitle={t.adminConsoleBody}
      />

      {/* ------------------------------------------------------- overview */}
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
          value={overview ? `${Math.round(overview.revenueCents / 100)} DZD` : "—"}
          tone="violet"
        />
      </div>

      {/* ---------------------------------------------------------- admins */}
      <section className="mt-9">
        <PageTitle icon={<Crown className="size-5" />} title={t.admins} subtitle={t.adminsBody} />
        <div className="mt-4 flex flex-wrap gap-2">
          {(admins ?? []).map((a) => (
            <div
              key={a._id}
              className="flex items-center gap-2 rounded-xl border border-border/70 bg-card px-3 py-2"
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-primary to-chart-4 text-[11px] font-bold text-white">
                {(a.email ?? "?").slice(0, 1).toUpperCase()}
              </span>
              <span className="text-sm">{a.email}</span>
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
                      <span className="flex size-7 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-muted-foreground">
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
                      onClick={() => setGrantFor({ _id: s._id, email: s.email })}
                    >
                      {t.grantDaysHint.split(" ")[0]}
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
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </section>

      {/* --------------------------------------------------- grant pass */}
      <Dialog open={!!grantFor} onOpenChange={(o) => !o && setGrantFor(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{grantFor?.email}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t.grantDaysHint}</p>
          <div className="grid grid-cols-4 gap-2">
            {[7, 30, 90, 150].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setDays(n)}
                className={
                  days === n
                    ? "rounded-xl border-2 border-primary bg-primary/5 py-2.5 text-sm font-bold"
                    : "rounded-xl border border-border py-2.5 text-sm transition-colors hover:bg-accent/50"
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
                  await grantPass({ userId: grantFor._id, days });
                  toast.success(t.settingsSaved);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : String(e));
                }
                setGrantFor(null);
              }}
            >
              {interpolate(t.passMarkWas, { n: days })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
