import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState, AnswerSheetArt } from "@/components/Illustrations";
import { useI18n, interpolate } from "@/i18n/i18n";
import { CheckCheck, Flag, Gauge, TriangleAlert } from "lucide-react";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
const ALL = "all";

/**
 * Content quality: which questions are too hard, which are free marks, and which
 * students have flagged a faulty item.
 */
export function QuestionHealthPanel() {
  const { t } = useI18n();
  const [flag, setFlag] = useState<string>(ALL);
  const data = useQuery(api.quality.getQuestionHealth, {});
  const summary = useQuery(api.quality.getHealthSummary, {});

  const rows = (data ?? []).filter((r) => flag === ALL || r.flag === flag);
  const pct = (n: number) => `${Math.round(n * 100)}%`;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4">
        {(
          [
            ["tooHard", summary?.tooHard ?? 0, "destructive"],
            ["tooEasy", summary?.tooEasy ?? 0, "chart-2"],
            ["ok", summary?.ok ?? 0, "primary"],
            ["unseen", summary?.unseen ?? 0, "muted-foreground"],
          ] as const
        ).map(([key, value]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFlag(flag === key ? ALL : key)}
            className={
              flag === key
                ? "rounded-2xl border-2 border-primary bg-primary/5 p-4 text-start"
                : "rounded-2xl border border-border/70 bg-card p-4 text-start transition-colors hover:bg-muted/40"
            }
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t[`health_${key}` as "health_tooHard"]}
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">{value}</p>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Gauge className="size-4" />
          {t.healthBody}
        </p>
        <Select value={flag} onValueChange={setFlag}>
          <SelectTrigger className="h-9 w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t.healthAll}</SelectItem>
            <SelectItem value="tooHard">{t.health_tooHard}</SelectItem>
            <SelectItem value="tooEasy">{t.health_tooEasy}</SelectItem>
            <SelectItem value="ok">{t.health_ok}</SelectItem>
            <SelectItem value="unseen">{t.health_unseen}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        {data === undefined ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{t.loading}</p>
        ) : rows.length === 0 ? (
          <EmptyState art={<AnswerSheetArt className="w-full" />} title={t.healthEmpty} body={t.healthEmptyBody} />
        ) : (
          rows.map((r) => (
            <Card key={r.questionId} className="card-lift py-0">
              <CardContent className="py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={
                      r.flag === "tooHard"
                        ? "border-destructive/40 text-destructive"
                        : r.flag === "tooEasy"
                          ? "border-chart-2/40 text-chart-2"
                          : r.flag === "unseen"
                            ? "text-muted-foreground"
                            : "border-primary/30 text-primary"
                    }
                  >
                    {t[`health_${r.flag}` as "health_tooHard"]}
                  </Badge>
                  <Badge variant="secondary" className="truncate">
                    {r.examTitle}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {r.attempts === 0
                      ? t.healthNeverSeen
                      : interpolate(t.healthRate, {
                          pct: pct(r.successRate),
                          n: r.attempts,
                        })}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-sm font-medium">{r.prompt}</p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

/** Student-reported faulty questions, newest first. */
export function ReportsPanel() {
  const { t } = useI18n();
  const reports = useQuery(api.quality.listOpenReports);
  const resolve = useMutation(api.quality.resolveReport);

  const resolveOne = async (id: Id<"questionReports">) => {
    try {
      await resolve({ reportId: id });
      toast.success(t.reportResolved);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-3">
      {reports === undefined ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t.loading}</p>
      ) : reports.length === 0 ? (
        <EmptyState
          art={<AnswerSheetArt className="w-full" />}
          title={t.reportsEmpty}
          body={t.reportsEmptyBody}
        />
      ) : (
        reports.map((r) => (
          <Card key={r._id} className="card-lift py-0">
            <CardContent className="py-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="gap-1 border-destructive/30 text-destructive">
                  <Flag className="size-3" />
                  {t.reportsFlagged}
                </Badge>
                <Badge variant="secondary" className="truncate">
                  {r.examTitle}
                </Badge>
                <span className="text-xs text-muted-foreground">{r.student}</span>
              </div>
              <p className="mt-2 font-medium leading-relaxed">{r.prompt}</p>
              <p className="mt-1.5 text-sm text-chart-2">
                {t.correctAnswer}: {r.key.map((k) => LETTERS[k]).join(", ")}
              </p>
              {r.chosen.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  {t.yourAnswer}: {r.chosen.map((k) => LETTERS[k]).join(", ")}
                </p>
              )}
              {r.reason && (
                <p className="mt-2 rounded-xl bg-muted/50 px-3 py-2 text-sm italic text-muted-foreground">
                  {r.reason}
                </p>
              )}
              <div className="mt-3 flex justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => void resolveOne(r._id as Id<"questionReports">)}
                >
                  <CheckCheck className="size-3.5" />
                  {t.reportResolved}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}