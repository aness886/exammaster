import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { toast } from "sonner";
import { useNavigate } from "react-router";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AppShell, PageTitle } from "@/components/AppShell";
import { EmptyState, EmptyShelfArt } from "@/components/Illustrations";
import { useI18n, interpolate } from "@/i18n/i18n";
import { List, Play, Presentation, Swords, Timer } from "lucide-react";

/**
 * Concours blanc: a generated mock that mixes modules, so a student can rehearse
 * a full-year paper instead of one chapter at a time. Graded exactly like a real
 * paper — 20 points, the same cancellation rule, countdown or stopwatch.
 */
export default function Concours() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const sources = useQuery(api.mock.listMockSources, {});
  const start = useMutation(api.mock.startMockAttempt);

  const [picked, setPicked] = useState<Id<"modules">[]>([]);
  const [perModule, setPerModule] = useState(5);
  const [minutes, setMinutes] = useState(30);
  const [view, setView] = useState<"slide" | "list">("slide");
  const [busy, setBusy] = useState(false);

  const list = sources ?? [];
  const toggle = (id: Id<"modules">) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const total = picked.length * Math.max(1, perModule);

  const run = async () => {
    if (picked.length === 0) return;
    setBusy(true);
    try {
      const id = await start({
        moduleIds: picked,
        perModule,
        totalMinutes: minutes,
        viewMode: view,
        timeMode: "countdown",
      });
      navigate(`/take/mock/${id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };

  return (
    <AppShell
      width="max-w-3xl"
      crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.concoursTitle }]}
    >
      <PageTitle
        icon={<Swords className="size-5" />}
        title={t.concoursTitle}
        subtitle={t.concoursBody}
      />

      <Card className="card-soft mt-7 py-0">
        <CardContent className="py-5">
          {/* Modules */}
          <p className="text-sm font-bold">{t.concoursModules}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t.concoursModulesHint}</p>
          {sources === undefined ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : list.length === 0 ? (
            <EmptyState
              art={<EmptyShelfArt className="w-full" />}
              title={t.concoursNoModules}
              body={t.concoursModulesHint}
            />
          ) : (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {list.map((m) => (
                <button
                  key={m.moduleId}
                  type="button"
                  onClick={() => toggle(m.moduleId)}
                  className={
                    picked.includes(m.moduleId)
                      ? "flex items-center gap-2.5 rounded-xl is-selected px-3 py-2.5 text-start text-sm font-semibold text-primary"
                      : "flex items-center gap-2.5 rounded-xl border border-border px-3 py-2.5 text-start text-sm transition-colors hover:bg-muted/50"
                  }
                >
                  <Checkbox checked={picked.includes(m.moduleId)} tabIndex={-1} className="pointer-events-none" />
                  <span className="min-w-0 flex-1 truncate">{m.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {interpolate(t.concoursAvailable, { n: m.available })}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Size */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-muted-foreground">
              {t.concoursPerModule}
              <div className="mt-1.5 flex items-center gap-3">
                <input
                  type="range"
                  min={1}
                  max={20}
                  value={perModule}
                  onChange={(e) => setPerModule(Number(e.target.value))}
                  className="h-2 w-full accent-[var(--primary)]"
                />
                <span className="w-14 shrink-0 text-center font-mono text-sm font-bold tabular-nums">
                  {perModule}
                </span>
              </div>
            </label>
            <label className="block text-sm font-medium text-muted-foreground">
              {t.setupMinutes}
              <Input
                type="number"
                min={1}
                max={600}
                value={minutes}
                onChange={(e) =>
                  setMinutes(Math.max(1, Math.min(600, Number(e.target.value) || 1)))
                }
                className="mt-1.5"
              />
            </label>
          </div>

          {/* Layout */}
          <p className="mt-6 text-sm font-bold">{t.setupView}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {(
              [
                ["slide", Presentation, t.setupViewSlide],
                ["list", List, t.setupViewList],
              ] as const
            ).map(([value, Icon, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setView(value)}
                className={
                  view === value
                    ? "flex items-center gap-2 rounded-xl is-selected px-3 py-3 text-sm font-bold text-primary"
                    : "flex items-center gap-2 rounded-xl border border-border px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50"
                }
              >
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
            <p className="text-sm text-muted-foreground">
              {picked.length === 0
                ? t.concoursPickFirst
                : interpolate(t.concoursSummary, {
                    modules: picked.length,
                    questions: total,
                    minutes,
                  })}
            </p>
            <Button onClick={() => void run()} disabled={picked.length === 0 || busy} className="gap-2">
              <Play className="size-4 fill-current" />
              {t.concoursStart}
            </Button>
          </div>

          <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
            <Timer className="mt-0.5 size-3.5 shrink-0" />
            {t.concoursFootnote}
          </p>
        </CardContent>
      </Card>
    </AppShell>
  );
}