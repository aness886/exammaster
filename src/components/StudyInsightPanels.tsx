import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatTile } from "@/components/AppShell";
import { useI18n, interpolate } from "@/i18n/i18n";
import { type GradingMode } from "@/convex/exams";
import { type CohortStats, type StudentStats } from "@/lib/stats-types";
import { type Doc } from "@/convex/_generated/dataModel";

export { PredictionPanel, ReviewPresetControl, WeakTopicsPanel };

export function PredictionPanel({ prediction }: { prediction: { mark: number; total: number; status: string } | null }) {
  if (!prediction) return null;
  return (
    <Card>
      <CardContent>
        <p className="text-sm font-bold">Prediction: {prediction.mark}/{prediction.total}</p>
        <p className="text-xs text-muted-foreground">{prediction.status}</p>
      </CardContent>
    </Card>
  );
}

export function ReviewPresetControl() {
  return <div className="text-sm text-muted-foreground">Review preset control placeholder</div>;
}

export function WeakTopicsPanel({ weakTopics }: { weakTopics: { _id: string; scorePct: number }[] }) {
  if (!weakTopics.length) return <div className="text-sm text-muted-foreground">No weak topics</div>;
  return (
    <div>
      <p className="text-sm font-bold">Weak topics</p>
      <div className="mt-2 space-y-2">
        {weakTopics.map((t) => (
          <div key={t._id} className="rounded-lg border border-border/60 p-3">
            <p className="text-sm font-semibold">{t._id}</p>
            <p className="text-xs text-muted-foreground">{t.scorePct}%</p>
          </div>
        ))}
      </div>
    </div>
  );
}
