import { Link } from "react-router";
import { useMutation, useQuery } from "convex/react";
import { AlertTriangle, ChevronRight, Sparkles, Target, TrendingUp } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { MIN_RUNS_FOR_PREDICTION } from "@/convex/studyAnalytics";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useI18n, interpolate } from "@/i18n/i18n";
import type { StudyInsights } from "@/lib/stats-types";

/**
 * The two things a student actually opens "My stats" for: what I'm weakest at,
 * and where that leaves me. Both read from the same record the stats page
 * already loads, so neither adds a query.
 */

/** Tone for a miss rate — the worse it is, the hotter the colour. */
function tone(missRate: number | null, pct: number): string {
  const severity = missRate ?? 100 - pct;
  if (severity >= 60) return "bg-destructive";
  if (severity >= 40) return "bg-chart-3";
  return "bg-chart-2";
}

export function WeakTopicsPanel({
  weakTopics,
}: {
  weakTopics: StudyInsights["weakTopics"];
}) {
  const { t } = useI18n();
  if (weakTopics.length === 0) return null;

  return (
    <Card className="card-soft py-0">
      <CardContent className="py-5">
        <div className="flex items-start gap-2">
          <Target className="mt-0.5 size-4 shrink-0 text-chart-3" />
          <div>
            <p className="text-sm font-bold">{t.weakTopicsTitle}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{t.weakTopicsBody}</p>
          </div>
        </div>

        <ol className="mt-4 space-y-2.5">
          {weakTopics.map((topic) => (
            <li key={topic.moduleId}>
              <Link
                to={`/module/${topic.moduleId}`}
                className="group flex items-center gap-3 rounded-xl border border-border/60 bg-background/40 p-3 transition-colors hover:border-primary/40 hover:bg-primary/5"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-bold tabular-nums">
                  {topic.rank + 1}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold">{topic.title}</span>
                    {!topic.confident && (
                      <Badge variant="secondary" className="shrink-0 text-[10px]">
                        {t.weakTopicLowData}
                      </Badge>
                    )}
                  </div>
                  {topic.yearTitle ? (
                    <p className="truncate text-xs text-muted-foreground">{topic.yearTitle}</p>
                  ) : null}

                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full ${tone(topic.missRate, topic.pct)}`}
                      // Bar length is what they get right, so longer reads better.
                      style={{ width: `${Math.max(4, Math.min(100, topic.pct))}%` }}
                    />
                  </div>

                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {topic.missRate !== null
                      ? interpolate(t.weakTopicMissRate, {
                          n: topic.missRate,
                          runs: topic.runs,
                        })
                      : interpolate(t.weakTopicScoreOnly, { pct: topic.pct, runs: topic.runs })}
                  </p>
                </div>

                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
              </Link>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

export function PredictionPanel({ prediction }: { prediction: StudyInsights["prediction"] }) {
  const { t } = useI18n();
  if (prediction.sampleSize === 0) return null;

  // Below the evidence threshold we show the practice count instead of a
  // number. A confident-looking estimate on two runs would be a lie.
  if (!prediction.reliable) {
    return (
      <Card className="card-soft py-0">
        <CardContent className="py-5">
          <div className="flex items-start gap-2">
            <TrendingUp className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <p className="text-sm font-bold">{t.predictedMarkTitle}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {interpolate(t.predictedMarkNeedRuns, {
                  n: prediction.sampleSize,
                  needed: MIN_RUNS_FOR_PREDICTION,
                })}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const pct =
    (prediction.mid / 20) * 100;

  return (
    <Card className="card-soft py-0">
      <CardContent className="py-5">
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-bold">{t.predictedMarkTitle}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{t.predictedMarkBody}</p>
          </div>
        </div>

        <div className="mt-5 flex items-end gap-2">
          <span className="text-4xl font-black tabular-nums leading-none">
            {prediction.mid.toFixed(1)}
          </span>
          <span className="pb-1 text-sm text-muted-foreground">/ 20</span>
        </div>

        <div className="mt-4">
          {/* The band, positioned as a share of the /20 scale. */}
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="absolute h-full rounded-full bg-primary/40"
              style={{
                left: `${(prediction.low / 20) * 100}%`,
                width: `${((prediction.high - prediction.low) / 20) * 100}%`,
              }}
            />
            <div
              className="absolute h-full w-0.5 bg-primary"
              style={{ left: `${pct}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-xs tabular-nums text-muted-foreground">
            <span>{prediction.low.toFixed(1)}</span>
            <span>{prediction.high.toFixed(1)}</span>
          </div>
        </div>

        <p className="mt-3 text-xs text-muted-foreground">
          {interpolate(t.predictedMarkRuns, { n: prediction.sampleSize })}
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * How often a missed question comes back. Affects only future papers, so the
 * note says so rather than pretending past scheduling changes.
 */
export function ReviewPresetControl() {
  const { t } = useI18n();
  const current = useQuery(api.study.getReviewPreset);
  const setPreset = useMutation(api.study.setReviewPreset);

  if (current === undefined) return null;

  const options = [
    { id: "intensive", label: t.reviewIntensive },
    { id: "standard", label: t.reviewStandard },
    { id: "relaxed", label: t.reviewRelaxed },
  ] as const;

  return (
    <Card className="card-soft py-0">
      <CardContent className="py-5">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-sm font-bold">{t.reviewPresetTitle}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{t.reviewPresetBody}</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {options.map((o) => (
            <Button
              key={o.id}
              size="sm"
              variant={current === o.id ? "default" : "outline"}
              onClick={() => void setPreset({ preset: o.id })}
              aria-pressed={current === o.id}
            >
              {o.label}
            </Button>
          ))}
        </div>

        <p className="mt-3 text-xs text-muted-foreground">
          {current === "intensive"
            ? t.reviewIntensiveBody
            : current === "relaxed"
              ? t.reviewRelaxedBody
              : t.reviewStandardBody}
        </p>
      </CardContent>
    </Card>
  );
  }
