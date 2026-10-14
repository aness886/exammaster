import { Card, CardContent } from "@/components/ui/card";
import { useI18n, interpolate } from "@/i18n/i18n";
import { type StudyInsights } from "@/lib/stats-types";

/**
 * Recent-form estimate of the final /20 mark: a mid point plus the band it
 * should land in, with an honest "not enough data" note until it means
 * something.
 */
export function PredictionPanel({
  prediction,
}: {
  prediction: StudyInsights["prediction"] | null;
}) {
  const { t } = useI18n();
  if (!prediction) return null;
  const { mid, low, high, reliable } = prediction;
  return (
    <Card>
      <CardContent className="space-y-1.5 py-5">
        <p className="text-sm font-semibold text-muted-foreground">{t.predictionTitle}</p>
        <p className="text-3xl font-extrabold tabular-nums leading-none">
          {mid}
          <span className="text-sm font-medium text-muted-foreground">/20</span>
        </p>
        <p className="text-xs text-muted-foreground">
          {interpolate(t.predictionRange, { low, high })}
        </p>
        {!reliable && (
          <p className="text-xs text-muted-foreground">{t.predictionUnreliable}</p>
        )}
      </CardContent>
    </Card>
  );
}

/** Placeholder for the spaced-repetition preset switch (planned). */
export function ReviewPresetControl() {
  return <div className="text-sm text-muted-foreground">Review preset control placeholder</div>;
}

/** The modules costing the student the most marks, worst first. */
export function WeakTopicsPanel({ weakTopics }: { weakTopics: StudyInsights["weakTopics"] }) {
  const { t } = useI18n();
  if (!weakTopics.length) {
    return <p className="text-sm text-muted-foreground">{t.weakTopicsEmpty}</p>;
  }
  return (
    <Card>
      <CardContent className="space-y-3 py-5">
        <p className="text-sm font-semibold text-muted-foreground">{t.weakTopicsTitle}</p>
        {weakTopics.map((w) => (
          <div
            key={w.moduleId}
            className="flex items-center justify-between gap-3 rounded-xl border border-border/60 px-3 py-2"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{w.title}</p>
              {w.yearTitle && (
                <p className="text-xs text-muted-foreground">{w.yearTitle}</p>
              )}
            </div>
            <div className="shrink-0 text-end">
              <p className="text-sm font-bold tabular-nums">{w.pct}%</p>
              <p className="text-[11px] text-muted-foreground">
                {interpolate(t.weakTopicsRuns, { n: w.runs })}
              </p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
