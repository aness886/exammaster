import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatTile } from "@/components/AppShell";
import { useI18n, interpolate } from "@/i18n/i18n";
import {
  Activity,
  BarChart3,
  Clock,
  Flame,
  ListChecks,
  Target,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
// The canonical shapes live in @/lib/stats-types (shared with the queries).
import type { CohortStats as CohortShape, StudentStats as StudentShape } from "@/lib/stats-types";
import {
  PredictionPanel,
  ReviewPresetControl,
  WeakTopicsPanel,
} from "@/components/StudyInsightPanels";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

/**
 * Presentation layer for the stats database.
 *
 * `StudentStatsView` renders one student's full record (used by /stats and by
 * the admin drill-down) and `CohortStatsView` renders every student rolled up
 * together. Both are pure renderers so the two entry points stay identical.
 */

const CHART_TOOLTIP = {
  fontSize: 12,
  borderRadius: 12,
  border: "1px solid var(--border)",
  background: "var(--card)",
  color: "var(--card-foreground)",
};

function hours(ms: number): string {
  const h = ms / 3_600_000;
  return h >= 1 ? `${Math.round(h)} h` : `${Math.round(ms / 60000)} min`;
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="card-soft mt-5 py-0">
      <CardContent className="py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold">{title}</p>
          {action}
        </div>
        <div className="mt-4">{children}</div>
      </CardContent>
    </Card>
  );
}

/** Thin horizontal accuracy bar used in the question lists. */
function AccuracyBar({ value }: { value: number }) {
  const tone = value >= 70 ? "bg-chart-2" : value >= 40 ? "bg-chart-3" : "bg-destructive";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

// ---------------------------------------------------------------- student

export function StudentStatsView({ data }: { data: StudentShape | undefined }) {
  const { t, locale } = useI18n();

  if (!data || data.totals.attempts === 0) {
    return (
      <p className="card-soft mt-6 p-6 text-center text-sm text-muted-foreground">
        {t.statsNoData}
      </p>
    );
  }

  const fmtDate = (ms: number) =>
    new Date(ms).toLocaleDateString(locale, { day: "numeric", month: "short" });
  const trend = [...data.history].reverse();

  return (
    <div>
      {/* headline tiles */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          icon={<Activity className="size-5" />}
          label={t.statAttempts}
          value={data.totals.attempts}
          tone="primary"
        />
        <StatTile
          icon={<Target className="size-5" />}
          label={t.accuracy}
          value={`${data.totals.accuracy}%`}
          tone="green"
        />
        <StatTile
          icon={<TrendingUp className="size-5" />}
          label={`${t.bestScore}`}
          value={`${data.totals.avgScore}%`}
          tone="amber"
        />
        <StatTile
          icon={<Flame className="size-5" />}
          label={t.streak}
          value={data.user.streak}
          tone="violet"
        />
        <StatTile
          icon={<ListChecks className="size-5" />}
          label={t.questionsDone}
          value={data.totals.questionsAnswered}
          tone="primary"
        />
        <StatTile
          icon={<Trophy className="size-5" />}
          label={t.statsPassRate}
          value={`${data.totals.passRate}%`}
          tone="green"
        />
        <StatTile
          icon={<Clock className="size-5" />}
          label={t.statsTime}
          value={hours(data.totals.timeMs)}
          tone="amber"
        />
        <StatTile
          icon={<BarChart3 className="size-5" />}
          label={t.statsPapersTaken}
          value={data.totals.distinctExams}
          tone="violet"
        />
      </div>

      {/* What to fix next, and where that leaves them. */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <PredictionPanel prediction={data.prediction} />
        <ReviewPresetControl />
      </div>

      {data.weakTopics.length > 0 && (
        <div className="mt-5">
          <WeakTopicsPanel weakTopics={data.weakTopics} />
        </div>
      )}

      {/* score trend */}
      <Section title={t.statsScoreTrend}>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend} margin={{ top: 4, right: 6, bottom: 0, left: -22 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="at"
                tickFormatter={(v: number) => fmtDate(v)}
                tick={{ fontSize: 10 }}
                stroke="var(--muted-foreground)"
                minTickGap={24}
              />
              <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" width={40} />
              <Tooltip
                contentStyle={CHART_TOOLTIP}
                labelFormatter={(v) => fmtDate(Number(v))}
                formatter={(v: number | string, name: string) => [
                  `${v}%`,
                  name === "pct" ? t.accuracy : name,
                ]}
              />
              <Line
                type="monotone"
                dataKey="pct"
                stroke="var(--primary)"
                strokeWidth={2.5}
                dot={{ r: 2.5 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Section>

      {/* practice rhythm */}
      <Section title={t.statsPracticeMinutes}>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.daily} margin={{ top: 4, right: 6, bottom: 0, left: -22 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="day"
                tickFormatter={(v: number) =>
                  new Date((v - 1) * 86_400_000).toLocaleDateString(locale, {
                    day: "numeric",
                    month: "short",
                  })
                }
                tick={{ fontSize: 10 }}
                stroke="var(--muted-foreground)"
                minTickGap={20}
              />
              <YAxis tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" width={40} />
              <Tooltip
                contentStyle={CHART_TOOLTIP}
                labelFormatter={(v) =>
                  new Date((Number(v) - 1) * 86_400_000).toLocaleDateString(locale)
                }
                formatter={(v: number | string) => [`${v} min`, t.statsPracticeMinutes]}
              />
              <Bar dataKey="minutes" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Section>

      {/* per-paper table */}
      <Section title={t.statsByExam}>
        <div className="space-y-2.5">
          {data.byExam.map((e) => (
            <div key={e.examId} className="rounded-xl border border-border/60 bg-card/60 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{e.title}</p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {e.moduleTitle || "—"} · {e.attempts} {t.statAttempts.toLowerCase()}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-end">
                  <div>
                    <p className="text-sm font-bold tabular-nums">{e.avgPct}%</p>
                    <p className="text-[11px] text-muted-foreground">{t.avgScoreCol}</p>
                  </div>
                  <div>
                    <p className="text-sm font-bold tabular-nums">
                      {e.avgMark === null ? "—" : `${e.avgMark}/20`}
                    </p>
                    <p className="text-[11px] text-muted-foreground">{t.statsAvgMark}</p>
                  </div>
                  <div>
                    <p className="text-sm font-bold tabular-nums">
                      {e.bestPct}%
                    </p>
                    <p className="text-[11px] text-muted-foreground">{t.bestScore}</p>
                  </div>
                </div>
              </div>
              <div className="mt-2.5">
                <AccuracyBar value={e.avgPct} />
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* topics + difficulty + confidence */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="card-soft py-0">
          <CardContent className="py-5">
            <p className="text-sm font-bold">{t.statsByTopic}</p>
            {data.byTopic.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">{t.statsNoData}</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {data.byTopic.slice(0, 10).map((topic) => (
                  <div key={topic.tag}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium capitalize">{topic.tag}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {topic.accuracy}% · {interpolate(t.statsSeen, { n: topic.seen })}
                      </span>
                    </div>
                    <div className="mt-1">
                      <AccuracyBar value={topic.accuracy} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card className="card-soft py-0">
            <CardContent className="py-5">
              <p className="text-sm font-bold">{t.statsByDifficulty}</p>
              <div className="mt-4 space-y-2.5">
                {data.byDifficulty.map((d) => (
                  <div key={d.level} className="flex items-center gap-3">
                    <span className="w-20 shrink-0 text-xs font-medium capitalize">
                      {d.level === "unset" ? t.statsNever : d.level}
                    </span>
                    <div className="flex-1">
                      <AccuracyBar value={d.accuracy} />
                    </div>
                    <span className="w-16 shrink-0 text-end text-xs tabular-nums text-muted-foreground">
                      {d.accuracy}%
                    </span>
                  </div>
                ))}
                {data.byDifficulty.length === 0 && (
                  <p className="text-sm text-muted-foreground">{t.statsNoData}</p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="card-soft py-0">
            <CardContent className="py-5">
              <p className="text-sm font-bold">{t.statsConfidence}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-border/60 p-3">
                  <p className="text-xs text-muted-foreground">{t.statsSure}</p>
                  <p className="mt-1 text-xl font-extrabold tabular-nums">
                    {data.confidence.sure === null ? "—" : `${data.confidence.sure}%`}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {interpolate(t.statsSeen, { n: data.confidence.sureSeen })}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 p-3">
                  <p className="text-xs text-muted-foreground">{t.statsGuess}</p>
                  <p className="mt-1 text-xl font-extrabold tabular-nums">
                    {data.confidence.guess === null ? "—" : `${data.confidence.guess}%`}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {interpolate(t.statsSeen, { n: data.confidence.guessSeen })}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* weakest questions */}
      <Section title={t.statsWeakestQuestions}>
        <div className="space-y-2.5">
          {data.weakestQuestions.map((q, i) => (
            <div key={`${i}-${q.prompt.slice(0, 24)}`} className="rounded-xl border border-border/60 p-3.5">
              <p className="line-clamp-2 text-sm font-medium">{q.prompt}</p>
              <div className="mt-2 flex items-center gap-3">
                <div className="flex-1">
                  <AccuracyBar value={q.accuracy} />
                </div>
                <span className="shrink-0 text-xs font-bold tabular-nums">{q.accuracy}%</span>
                <Badge variant="secondary" className="shrink-0 text-[11px]">
                  {interpolate(t.statsSeen, { n: q.seen })}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* full attempt log */}
      <Section title={t.statAttempts}>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="py-2 text-start font-medium">{t.statsPaper}</th>
                <th className="py-2 text-end font-medium">{t.statAttempts}</th>
                <th className="py-2 text-end font-medium">{t.accuracy}</th>
                <th className="py-2 text-end font-medium">/20</th>
                <th className="py-2 text-end font-medium">{t.statsTime}</th>
                <th className="py-2 text-end font-medium">{t.lastActive}</th>
              </tr>
            </thead>
            <tbody>
              {data.history.slice(0, 30).map((h) => (
                <tr key={h.attemptId} className="border-t border-border/50">
                  <td className="max-w-[16rem] truncate py-2.5 pe-3 font-medium">{h.examTitle}</td>
                  <td className="py-2.5 text-end tabular-nums">{h.total}</td>
                  <td className="py-2.5 text-end tabular-nums font-semibold">{h.pct}%</td>
                  <td className="py-2.5 text-end tabular-nums">{h.mark20}</td>
                  <td className="py-2.5 text-end tabular-nums text-muted-foreground">
                    {hours(h.durationMs)}
                  </td>
                  <td className="py-2.5 text-end tabular-nums text-muted-foreground">
                    {new Date(h.at).toLocaleDateString(locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

// ---------------------------------------------------------------- cohort

export function CohortStatsView({
  data,
  onSelectStudent,
}: {
  data: CohortShape | undefined;
  onSelectStudent?: (id: string) => void;
}) {
  const { t, locale } = useI18n();

  if (!data) return null;

  const fmtDay = (day: number) =>
    new Date((day - 1) * 86_400_000).toLocaleDateString(locale, { day: "numeric", month: "short" });

  if (data.totals.attempts === 0) {
    return (
      <p className="card-soft mt-6 p-6 text-center text-sm text-muted-foreground">
        {t.statsCohortNoData}
      </p>
    );
  }

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          icon={<Users className="size-5" />}
          label={t.statStudents}
          value={data.totals.students}
          tone="primary"
        />
        <StatTile
          icon={<Activity className="size-5" />}
          label={t.statAttempts}
          value={data.totals.attempts}
          tone="green"
        />
        <StatTile
          icon={<TrendingUp className="size-5" />}
          label={t.accuracy}
          value={`${data.totals.accuracy}%`}
          tone="amber"
        />
        <StatTile
          icon={<Trophy className="size-5" />}
          label={t.statsAvgMark}
          value={`${data.totals.avgMark}/20`}
          tone="violet"
        />
        <StatTile
          icon={<Users className="size-5" />}
          label={t.statsActive7}
          value={data.totals.active7}
          tone="primary"
        />
        <StatTile
          icon={<Users className="size-5" />}
          label={t.statsActive30}
          value={data.totals.active30}
          tone="green"
        />
        <StatTile
          icon={<ListChecks className="size-5" />}
          label={t.statsAttemptsPerStudent}
          value={data.totals.attemptsPerStudent}
          tone="amber"
        />
        <StatTile
          icon={<Clock className="size-5" />}
          label={t.statsTime}
          value={hours(data.totals.timeMs)}
          tone="violet"
        />
      </div>

      {/* alerts an admin acts on */}
      {(data.totals.paidNoPractice > 0 || data.totals.neverPractised > 0) && (
        <Card className="card-soft mt-5 border-chart-3/40 bg-chart-3/5 py-0">
          <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4 text-sm">
            <span className="font-semibold text-chart-3">{t.statsNeedsAttention}</span>
            <span className="text-muted-foreground">
              {interpolate(t.statsPaidNoPractice, { n: data.totals.paidNoPractice })}
            </span>
            <span className="text-muted-foreground">
              {interpolate(t.statsNeverPractised, { n: data.totals.neverPractised })}
            </span>
            <span className="text-muted-foreground">{t.statsPassRate}: {data.totals.passRate}%</span>
          </CardContent>
        </Card>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="card-soft py-0">
          <CardContent className="py-5">
            <p className="text-sm font-bold">{t.statsDistribution}</p>
            <div className="mt-4 h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.distribution} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
                  <YAxis tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" width={40} allowDecimals={false} />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP}
                    formatter={(v: number | string) => [`${v}`, t.statAttempts]}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {data.distribution.map((b, i) => (
                      <Cell
                        key={b.label}
                        fill={
                          i < 2
                            ? "var(--destructive)"
                            : i < 4
                              ? "var(--chart-3)"
                              : "var(--chart-2)"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="card-soft py-0">
          <CardContent className="py-5">
            <p className="text-sm font-bold">{t.statsDailyActivity}</p>
            <div className="mt-4 h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.daily} margin={{ top: 4, right: 6, bottom: 0, left: -22 }}>
                  <defs>
                    <linearGradient id="cohortFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tickFormatter={(v: number) => fmtDay(v)}
                    tick={{ fontSize: 10 }}
                    stroke="var(--muted-foreground)"
                    minTickGap={22}
                  />
                  <YAxis tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" width={40} allowDecimals={false} />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP}
                    labelFormatter={(v) => fmtDay(Number(v))}
                  />
                  <Area
                    type="monotone"
                    dataKey="attempts"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    fill="url(#cohortFill)"
                  />
                  <Line
                    type="monotone"
                    dataKey="students"
                    stroke="var(--chart-4)"
                    strokeWidth={2}
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* per-paper cohort performance */}
      <Section title={t.statsByExam}>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="py-2 text-start font-medium">{t.statsPaper}</th>
                <th className="py-2 text-end font-medium">{t.statAttempts}</th>
                <th className="py-2 text-end font-medium">{t.statsStudentsCount}</th>
                <th className="py-2 text-end font-medium">{t.accuracy}</th>
                <th className="py-2 text-end font-medium">{t.statsPassRate}</th>
                <th className="py-2 text-end font-medium">{t.statsAvgTime}</th>
              </tr>
            </thead>
            <tbody>
              {data.byExam.map((e) => (
                <tr key={e.examId} className="border-t border-border/50">
                  <td className="max-w-[18rem] truncate py-2.5 pe-3 font-medium">{e.title}</td>
                  <td className="py-2.5 text-end tabular-nums">{e.attempts}</td>
                  <td className="py-2.5 text-end tabular-nums">{e.students}</td>
                  <td className="py-2.5 text-end tabular-nums font-semibold">{e.avgPct}%</td>
                  <td className="py-2.5 text-end tabular-nums">
                    {e.passRate === null ? "—" : `${e.passRate}%`}
                  </td>
                  <td className="py-2.5 text-end tabular-nums text-muted-foreground">
                    {e.avgMinutes} min
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="card-soft py-0">
          <CardContent className="py-5">
            <p className="text-sm font-bold">{t.accuracyByModule}</p>
            <div className="mt-4 space-y-2.5">
              {data.byModule.map((m) => (
                <div key={m.title || "other"}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium">{m.title || "—"}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {m.avgPct}% · {m.attempts}
                    </span>
                  </div>
                  <div className="mt-1">
                    <AccuracyBar value={m.avgPct} />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="card-soft py-0">
          <CardContent className="py-5">
            <p className="text-sm font-bold">{t.statsHardestQuestions}</p>
            <div className="mt-4 space-y-2.5">
              {data.hardestQuestions.map((q, i) => (
                <div key={`${i}-${q.prompt.slice(0, 24)}`}>
                  <p className="line-clamp-2 text-sm">{q.prompt}</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="flex-1">
                      <AccuracyBar value={q.accuracy} />
                    </div>
                    <span className="shrink-0 text-xs font-bold tabular-nums">{q.accuracy}%</span>
                    <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                      ×{q.seen}
                    </span>
                  </div>
                </div>
              ))}
              {data.hardestQuestions.length === 0 && (
                <p className="text-sm text-muted-foreground">{t.statsNoData}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* every student */}
      <Section title={t.statsEveryStudent} action={<p className="text-xs text-muted-foreground">{t.statsClickStudent}</p>}>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="py-2 text-start font-medium">{t.statsName}</th>
                <th className="py-2 text-end font-medium">{t.statAttempts}</th>
                <th className="py-2 text-end font-medium">{t.questionsDone}</th>
                <th className="py-2 text-end font-medium">{t.accuracy}</th>
                <th className="py-2 text-end font-medium">/20</th>
                <th className="py-2 text-end font-medium">{t.lastActive}</th>
              </tr>
            </thead>
            <tbody>
              {data.students.map((s) => (
                <tr
                  key={s._id}
                  className={`border-t border-border/50 ${onSelectStudent ? "cursor-pointer hover:bg-muted/40" : ""}`}
                  onClick={onSelectStudent ? () => onSelectStudent(s._id) : undefined}
                >
                  <td className="max-w-[16rem] truncate py-2.5 pe-3 font-medium">
                    {s.name || s.email}
                  </td>
                  <td className="py-2.5 text-end tabular-nums">{s.attempts}</td>
                  <td className="py-2.5 text-end tabular-nums">{s.questions}</td>
                  <td className="py-2.5 text-end tabular-nums font-semibold">
                    {s.accuracy === null ? "—" : `${s.accuracy}%`}
                  </td>
                  <td className="py-2.5 text-end tabular-nums">
                    {s.bestMark === null ? "—" : s.bestMark}
                  </td>
                  <td className="py-2.5 text-end tabular-nums text-muted-foreground">
                    {s.lastAt
                      ? new Date(s.lastAt).toLocaleDateString(locale)
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
                }import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatTile } from "@/components/AppShell";
import { useI18n, interpolate } from "@/i18n/i18n";
import {
  Activity,
  BarChart3,
  Clock,
  Flame,
  ListChecks,
  Target,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
// The canonical shapes live in @/lib/stats-types (shared with the queries).
import type { CohortStats as CohortShape, StudentStats as StudentShape } from "@/lib/stats-types";
import {
  PredictionPanel,
  ReviewPresetControl,
  WeakTopicsPanel,
} from "@/components/StudyInsightPanels";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

/**
 * Presentation layer for the stats database.
 *
 * `StudentStatsView` renders one student's full record (used by /stats and by
 * the admin drill-down) and `CohortStatsView` renders every student rolled up
 * together. Both are pure renderers so the two entry points stay identical.
 */

const CHART_TOOLTIP = {
  fontSize: 12,
  borderRadius: 12,
  border: "1px solid var(--border)",
  background: "var(--card)",
  color: "var(--card-foreground)",
};

function hours(ms: number): string {
  const h = ms / 3_600_000;
  return h >= 1 ? `${Math.round(h)} h` : `${Math.round(ms / 60000)} min`;
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="card-soft mt-5 py-0">
      <CardContent className="py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold">{title}</p>
          {action}
        </div>
        <div className="mt-4">{children}</div>
      </CardContent>
    </Card>
  );
}

/** Thin horizontal accuracy bar used in the question lists. */
function AccuracyBar({ value }: { value: number }) {
  const tone = value >= 70 ? "bg-chart-2" : value >= 40 ? "bg-chart-3" : "bg-destructive";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

// ---------------------------------------------------------------- student

export function StudentStatsView({ data }: { data: StudentShape | undefined }) {
  const { t, locale } = useI18n();

  if (!data || data.totals.attempts === 0) {
    return (
      <p className="card-soft mt-6 p-6 text-center text-sm text-muted-foreground">
        {t.statsNoData}
      </p>
    );
  }

  const fmtDate = (ms: number) =>
    new Date(ms).toLocaleDateString(locale, { day: "numeric", month: "short" });
  const trend = [...data.history].reverse();

  return (
    <div>
      {/* headline tiles */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          icon={<Activity className="size-5" />}
          label={t.statAttempts}
          value={data.totals.attempts}
          tone="primary"
        />
        <StatTile
          icon={<Target className="size-5" />}
          label={t.accuracy}
          value={`${data.totals.accuracy}%`}
          tone="green"
        />
        <StatTile
          icon={<TrendingUp className="size-5" />}
          label={`${t.bestScore}`}
          value={`${data.totals.avgScore}%`}
          tone="amber"
        />
        <StatTile
          icon={<Flame className="size-5" />}
          label={t.streak}
          value={data.user.streak}
          tone="violet"
        />
        <StatTile
          icon={<ListChecks className="size-5" />}
          label={t.questionsDone}
          value={data.totals.questionsAnswered}
          tone="primary"
        />
        <StatTile
          icon={<Trophy className="size-5" />}
          label={t.statsPassRate}
          value={`${data.totals.passRate}%`}
          tone="green"
        />
        <StatTile
          icon={<Clock className="size-5" />}
          label={t.statsTime}
          value={hours(data.totals.timeMs)}
          tone="amber"
        />
        <StatTile
          icon={<BarChart3 className="size-5" />}
          label={t.statsPapersTaken}
          value={data.totals.distinctExams}
          tone="violet"
        />
      </div>

      {/* What to fix next, and where that leaves them. */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <PredictionPanel prediction={data.prediction} />
        <ReviewPresetControl />
      </div>

      {data.weakTopics.length > 0 && (
        <div className="mt-5">
          <WeakTopicsPanel weakTopics={data.weakTopics} />
        </div>
      )}

      {/* score trend */}
      <Section title={t.statsScoreTrend}>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend} margin={{ top: 4, right: 6, bottom: 0, left: -22 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="at"
                tickFormatter={(v: number) => fmtDate(v)}
                tick={{ fontSize: 10 }}
                stroke="var(--muted-foreground)"
                minTickGap={24}
              />
              <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" width={40} />
              <Tooltip
                contentStyle={CHART_TOOLTIP}
                labelFormatter={(v) => fmtDate(Number(v))}
                formatter={(v: number | string, name: string) => [
                  `${v}%`,
                  name === "pct" ? t.accuracy : name,
                ]}
              />
              <Line
                type="monotone"
                dataKey="pct"
                stroke="var(--primary)"
                strokeWidth={2.5}
                dot={{ r: 2.5 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Section>

      {/* practice rhythm */}
      <Section title={t.statsPracticeMinutes}>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.daily} margin={{ top: 4, right: 6, bottom: 0, left: -22 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="day"
                tickFormatter={(v: number) =>
                  new Date((v - 1) * 86_400_000).toLocaleDateString(locale, {
                    day: "numeric",
                    month: "short",
                  })
                }
                tick={{ fontSize: 10 }}
                stroke="var(--muted-foreground)"
                minTickGap={20}
              />
              <YAxis tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" width={40} />
              <Tooltip
                contentStyle={CHART_TOOLTIP}
                labelFormatter={(v) =>
                  new Date((Number(v) - 1) * 86_400_000).toLocaleDateString(locale)
                }
                formatter={(v: number | string) => [`${v} min`, t.statsPracticeMinutes]}
              />
              <Bar dataKey="minutes" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Section>

      {/* per-paper table */}
      <Section title={t.statsByExam}>
        <div className="space-y-2.5">
          {data.byExam.map((e) => (
            <div key={e.examId} className="rounded-xl border border-border/60 bg-card/60 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{e.title}</p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {e.moduleTitle || "—"} · {e.attempts} {t.statAttempts.toLowerCase()}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-end">
                  <div>
                    <p className="text-sm font-bold tabular-nums">{e.avgPct}%</p>
                    <p className="text-[11px] text-muted-foreground">{t.avgScoreCol}</p>
                  </div>
                  <div>
                    <p className="text-sm font-bold tabular-nums">
                      {e.avgMark === null ? "—" : `${e.avgMark}/20`}
                    </p>
                    <p className="text-[11px] text-muted-foreground">{t.statsAvgMark}</p>
                  </div>
                  <div>
                    <p className="text-sm font-bold tabular-nums">
                      {e.bestPct}%
                    </p>
                    <p className="text-[11px] text-muted-foreground">{t.bestScore}</p>
                  </div>
                </div>
              </div>
              <div className="mt-2.5">
                <AccuracyBar value={e.avgPct} />
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* topics + difficulty + confidence */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="card-soft py-0">
          <CardContent className="py-5">
            <p className="text-sm font-bold">{t.statsByTopic}</p>
            {data.byTopic.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">{t.statsNoData}</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {data.byTopic.slice(0, 10).map((topic) => (
                  <div key={topic.tag}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium capitalize">{topic.tag}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {topic.accuracy}% · {interpolate(t.statsSeen, { n: topic.seen })}
                      </span>
                    </div>
                    <div className="mt-1">
                      <AccuracyBar value={topic.accuracy} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card className="card-soft py-0">
            <CardContent className="py-5">
              <p className="text-sm font-bold">{t.statsByDifficulty}</p>
              <div className="mt-4 space-y-2.5">
                {data.byDifficulty.map((d) => (
                  <div key={d.level} className="flex items-center gap-3">
                    <span className="w-20 shrink-0 text-xs font-medium capitalize">
                      {d.level === "unset" ? t.statsNever : d.level}
                    </span>
                    <div className="flex-1">
                      <AccuracyBar value={d.accuracy} />
                    </div>
                    <span className="w-16 shrink-0 text-end text-xs tabular-nums text-muted-foreground">
                      {d.accuracy}%
                    </span>
                  </div>
                ))}
                {data.byDifficulty.length === 0 && (
                  <p className="text-sm text-muted-foreground">{t.statsNoData}</p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="card-soft py-0">
            <CardContent className="py-5">
              <p className="text-sm font-bold">{t.statsConfidence}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-border/60 p-3">
                  <p className="text-xs text-muted-foreground">{t.statsSure}</p>
                  <p className="mt-1 text-xl font-extrabold tabular-nums">
                    {data.confidence.sure === null ? "—" : `${data.confidence.sure}%`}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {interpolate(t.statsSeen, { n: data.confidence.sureSeen })}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 p-3">
                  <p className="text-xs text-muted-foreground">{t.statsGuess}</p>
                  <p className="mt-1 text-xl font-extrabold tabular-nums">
                    {data.confidence.guess === null ? "—" : `${data.confidence.guess}%`}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {interpolate(t.statsSeen, { n: data.confidence.guessSeen })}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* weakest questions */}
      <Section title={t.statsWeakestQuestions}>
        <div className="space-y-2.5">
          {data.weakestQuestions.map((q, i) => (
            <div key={`${i}-${q.prompt.slice(0, 24)}`} className="rounded-xl border border-border/60 p-3.5">
              <p className="line-clamp-2 text-sm font-medium">{q.prompt}</p>
              <div className="mt-2 flex items-center gap-3">
                <div className="flex-1">
                  <AccuracyBar value={q.accuracy} />
                </div>
                <span className="shrink-0 text-xs font-bold tabular-nums">{q.accuracy}%</span>
                <Badge variant="secondary" className="shrink-0 text-[11px]">
                  {interpolate(t.statsSeen, { n: q.seen })}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* full attempt log */}
      <Section title={t.statAttempts}>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="py-2 text-start font-medium">{t.statsPaper}</th>
                <th className="py-2 text-end font-medium">{t.statAttempts}</th>
                <th className="py-2 text-end font-medium">{t.accuracy}</th>
                <th className="py-2 text-end font-medium">/20</th>
                <th className="py-2 text-end font-medium">{t.statsTime}</th>
                <th className="py-2 text-end font-medium">{t.lastActive}</th>
              </tr>
            </thead>
            <tbody>
              {data.history.slice(0, 30).map((h) => (
                <tr key={h.attemptId} className="border-t border-border/50">
                  <td className="max-w-[16rem] truncate py-2.5 pe-3 font-medium">{h.examTitle}</td>
                  <td className="py-2.5 text-end tabular-nums">{h.total}</td>
                  <td className="py-2.5 text-end tabular-nums font-semibold">{h.pct}%</td>
                  <td className="py-2.5 text-end tabular-nums">{h.mark20}</td>
                  <td className="py-2.5 text-end tabular-nums text-muted-foreground">
                    {hours(h.durationMs)}
                  </td>
                  <td className="py-2.5 text-end tabular-nums text-muted-foreground">
                    {new Date(h.at).toLocaleDateString(locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

// ---------------------------------------------------------------- cohort

export function CohortStatsView({
  data,
  onSelectStudent,
}: {
  data: CohortShape | undefined;
  onSelectStudent?: (id: string) => void;
}) {
  const { t, locale } = useI18n();

  if (!data) return null;

  const fmtDay = (day: number) =>
    new Date((day - 1) * 86_400_000).toLocaleDateString(locale, { day: "numeric", month: "short" });

  if (data.totals.attempts === 0) {
    return (
      <p className="card-soft mt-6 p-6 text-center text-sm text-muted-foreground">
        {t.statsCohortNoData}
      </p>
    );
  }

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          icon={<Users className="size-5" />}
          label={t.statStudents}
          value={data.totals.students}
          tone="primary"
        />
        <StatTile
          icon={<Activity className="size-5" />}
          label={t.statAttempts}
          value={data.totals.attempts}
          tone="green"
        />
        <StatTile
          icon={<TrendingUp className="size-5" />}
          label={t.accuracy}
          value={`${data.totals.accuracy}%`}
          tone="amber"
        />
        <StatTile
          icon={<Trophy className="size-5" />}
          label={t.statsAvgMark}
          value={`${data.totals.avgMark}/20`}
          tone="violet"
        />
        <StatTile
          icon={<Users className="size-5" />}
          label={t.statsActive7}
          value={data.totals.active7}
          tone="primary"
        />
        <StatTile
          icon={<Users className="size-5" />}
          label={t.statsActive30}
          value={data.totals.active30}
          tone="green"
        />
        <StatTile
          icon={<ListChecks className="size-5" />}
          label={t.statsAttemptsPerStudent}
          value={data.totals.attemptsPerStudent}
          tone="amber"
        />
        <StatTile
          icon={<Clock className="size-5" />}
          label={t.statsTime}
          value={hours(data.totals.timeMs)}
          tone="violet"
        />
      </div>

      {/* alerts an admin acts on */}
      {(data.totals.paidNoPractice > 0 || data.totals.neverPractised > 0) && (
        <Card className="card-soft mt-5 border-chart-3/40 bg-chart-3/5 py-0">
          <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4 text-sm">
            <span className="font-semibold text-chart-3">{t.statsNeedsAttention}</span>
            <span className="text-muted-foreground">
              {interpolate(t.statsPaidNoPractice, { n: data.totals.paidNoPractice })}
            </span>
            <span className="text-muted-foreground">
              {interpolate(t.statsNeverPractised, { n: data.totals.neverPractised })}
            </span>
            <span className="text-muted-foreground">{t.statsPassRate}: {data.totals.passRate}%</span>
          </CardContent>
        </Card>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="card-soft py-0">
          <CardContent className="py-5">
            <p className="text-sm font-bold">{t.statsDistribution}</p>
            <div className="mt-4 h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.distribution} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
                  <YAxis tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" width={40} allowDecimals={false} />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP}
                    formatter={(v: number | string) => [`${v}`, t.statAttempts]}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {data.distribution.map((b, i) => (
                      <Cell
                        key={b.label}
                        fill={
                          i < 2
                            ? "var(--destructive)"
                            : i < 4
                              ? "var(--chart-3)"
                              : "var(--chart-2)"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="card-soft py-0">
          <CardContent className="py-5">
            <p className="text-sm font-bold">{t.statsDailyActivity}</p>
            <div className="mt-4 h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.daily} margin={{ top: 4, right: 6, bottom: 0, left: -22 }}>
                  <defs>
                    <linearGradient id="cohortFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tickFormatter={(v: number) => fmtDay(v)}
                    tick={{ fontSize: 10 }}
                    stroke="var(--muted-foreground)"
                    minTickGap={22}
                  />
                  <YAxis tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" width={40} allowDecimals={false} />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP}
                    labelFormatter={(v) => fmtDay(Number(v))}
                  />
                  <Area
                    type="monotone"
                    dataKey="attempts"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    fill="url(#cohortFill)"
                  />
                  <Line
                    type="monotone"
                    dataKey="students"
                    stroke="var(--chart-4)"
                    strokeWidth={2}
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* per-paper cohort performance */}
      <Section title={t.statsByExam}>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="py-2 text-start font-medium">{t.statsPaper}</th>
                <th className="py-2 text-end font-medium">{t.statAttempts}</th>
                <th className="py-2 text-end font-medium">{t.statsStudentsCount}</th>
                <th className="py-2 text-end font-medium">{t.accuracy}</th>
                <th className="py-2 text-end font-medium">{t.statsPassRate}</th>
                <th className="py-2 text-end font-medium">{t.statsAvgTime}</th>
              </tr>
            </thead>
            <tbody>
              {data.byExam.map((e) => (
                <tr key={e.examId} className="border-t border-border/50">
                  <td className="max-w-[18rem] truncate py-2.5 pe-3 font-medium">{e.title}</td>
                  <td className="py-2.5 text-end tabular-nums">{e.attempts}</td>
                  <td className="py-2.5 text-end tabular-nums">{e.students}</td>
                  <td className="py-2.5 text-end tabular-nums font-semibold">{e.avgPct}%</td>
                  <td className="py-2.5 text-end tabular-nums">
                    {e.passRate === null ? "—" : `${e.passRate}%`}
                  </td>
                  <td className="py-2.5 text-end tabular-nums text-muted-foreground">
                    {e.avgMinutes} min
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="card-soft py-0">
          <CardContent className="py-5">
            <p className="text-sm font-bold">{t.accuracyByModule}</p>
            <div className="mt-4 space-y-2.5">
              {data.byModule.map((m) => (
                <div key={m.title || "other"}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium">{m.title || "—"}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {m.avgPct}% · {m.attempts}
                    </span>
                  </div>
                  <div className="mt-1">
                    <AccuracyBar value={m.avgPct} />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="card-soft py-0">
          <CardContent className="py-5">
            <p className="text-sm font-bold">{t.statsHardestQuestions}</p>
            <div className="mt-4 space-y-2.5">
              {data.hardestQuestions.map((q, i) => (
                <div key={`${i}-${q.prompt.slice(0, 24)}`}>
                  <p className="line-clamp-2 text-sm">{q.prompt}</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="flex-1">
                      <AccuracyBar value={q.accuracy} />
                    </div>
                    <span className="shrink-0 text-xs font-bold tabular-nums">{q.accuracy}%</span>
                    <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                      ×{q.seen}
                    </span>
                  </div>
                </div>
              ))}
              {data.hardestQuestions.length === 0 && (
                <p className="text-sm text-muted-foreground">{t.statsNoData}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* every student */}
      <Section title={t.statsEveryStudent} action={<p className="text-xs text-muted-foreground">{t.statsClickStudent}</p>}>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="py-2 text-start font-medium">{t.statsName}</th>
                <th className="py-2 text-end font-medium">{t.statAttempts}</th>
                <th className="py-2 text-end font-medium">{t.questionsDone}</th>
                <th className="py-2 text-end font-medium">{t.accuracy}</th>
                <th className="py-2 text-end font-medium">/20</th>
                <th className="py-2 text-end font-medium">{t.lastActive}</th>
              </tr>
            </thead>
            <tbody>
              {data.students.map((s) => (
                <tr
                  key={s._id}
                  className={`border-t border-border/50 ${onSelectStudent ? "cursor-pointer hover:bg-muted/40" : ""}`}
                  onClick={onSelectStudent ? () => onSelectStudent(s._id) : undefined}
                >
                  <td className="max-w-[16rem] truncate py-2.5 pe-3 font-medium">
                    {s.name || s.email}
                  </td>
                  <td className="py-2.5 text-end tabular-nums">{s.attempts}</td>
                  <td className="py-2.5 text-end tabular-nums">{s.questions}</td>
                  <td className="py-2.5 text-end tabular-nums font-semibold">
                    {s.accuracy === null ? "—" : `${s.accuracy}%`}
                  </td>
                  <td className="py-2.5 text-end tabular-nums">
                    {s.bestMark === null ? "—" : s.bestMark}
                  </td>
                  <td className="py-2.5 text-end tabular-nums text-muted-foreground">
                    {s.lastAt
                      ? new Date(s.lastAt).toLocaleDateString(locale)
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
                    }
