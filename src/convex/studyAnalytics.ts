/**
 * Study-analytics rules, kept pure so they can be unit tested without a Convex
 * runtime. Three things live here:
 *
 *   1. `rankWeakTopics`     — which modules to fix first
 *   2. `predictMark`        — what that work is worth on a real paper
 *   3. `reviewIntervalDays` — the spaced-repetition ladder
 *
 * The prediction is deliberately conservative. A student told "you will score
 * 16" and then scores 11 has been told something worse than useless, so the
 * band widens whenever the evidence is thin.
 */

export type TopicScore = {
  moduleId: string;
  title: string;
  yearTitle?: string;
  /** Average score across runs, 0-100. */
  pct: number;
  runs: number;
  /** Questions answered wrong across those runs, if the caller has them. */
  misses?: number;
  /** Questions answered in total, if the caller has them. */
  answered?: number;
};

export type WeakTopic = TopicScore & {
  /** Worst-first rank, 0 = weakest. */
  rank: number;
  /** Share of questions missed, 0-100. Null when nothing is known yet. */
  missRate: number | null;
  /** How much room is left to gain, in points out of 100. */
  headroom: number;
  /** Whether there is enough evidence to say anything useful. */
  confident: boolean;
};

/**
 * Rank modules worst-first so the student fixes the highest-yield gap first.
 *
 * Ordering is by miss rate, not raw score: a module sat once and scored 40%
 * says less than one sat six times averaging 45%. Runs break the tie so a
 * heavily-practised module still sinks below a genuinely worse one.
 */
export function rankWeakTopics(
  topics: TopicScore[],
  opts: { minRuns?: number; limit?: number } = {},
): WeakTopic[] {
  const minRuns = opts.minRuns ?? 1;
  const limit = opts.limit ?? 5;

  const scored = topics
    .filter((t) => t.runs >= minRuns)
    .map((t) => {
      const missRate =
        typeof t.misses === "number" && typeof t.answered === "number" && t.answered > 0
          ? Math.round((t.misses / t.answered) * 100)
          : null;
      return {
        ...t,
        missRate,
        // With no miss data, fall back to the score itself as the signal.
        severity: missRate !== null ? missRate : Math.round(100 - t.pct),
        headroom: Math.max(0, 100 - t.pct),
        // Two runs is where a mean starts meaning something.
        confident: t.runs >= 2,
      };
    })
    .sort((a, b) => b.severity - a.severity || b.runs - a.runs);

  return scored.slice(0, limit).map((t, rank) => ({
    moduleId: t.moduleId,
    title: t.title,
    yearTitle: t.yearTitle,
    pct: t.pct,
    runs: t.runs,
    misses: t.misses,
    answered: t.answered,
    rank,
    missRate: t.missRate,
    headroom: t.headroom,
    confident: t.confident,
  }));
}

export type MarkPrediction = {
  /** Point on the /20 scale. */
  mid: number;
  low: number;
  high: number;
  /** Graded runs the estimate rests on. */
  sampleSize: number;
  /** False below the evidence threshold — the UI must not present a number. */
  reliable: boolean;
};

/** Graded runs needed before a predicted mark means anything. */
export const MIN_RUNS_FOR_PREDICTION = 3;

/**
 * Predict a mark out of 20 from recent runs.
 *
 * Recent form matters more than lifetime average — a student who has improved
 * over the last few papers should not be anchored to their first attempt. Only
 * the last `window` runs count, weighted so the most recent carries most.
 *
 * The band widens as the sample shrinks and as the runs disagree with each
 * other, so a confident-looking estimate is never given on thin evidence.
 */
export function predictMark(
  /** Recent runs, most recent last. Values are percentages 0-100. */
  scores: number[],
  opts: { window?: number; target?: number } = {},
): MarkPrediction {
  const window = opts.window ?? 6;
  const target = opts.target ?? 20;

  const recent = scores.filter((s) => Number.isFinite(s)).slice(-window);
  const n = recent.length;
  const toMark = (pct: number) => Math.round((pct / 100) * target * 10) / 10;

  if (n === 0) {
    return { mid: 0, low: 0, high: 0, sampleSize: 0, reliable: false };
  }

  // Linearly increasing weights: the newest run counts most.
  const weights = recent.map((_, i) => i + 1);
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const weighted = recent.reduce((sum, s, i) => sum + s * weights[i], 0) / weightSum;

  const mean = recent.reduce((a, b) => a + b, 0) / n;
  const variance = recent.reduce((a, s) => a + (s - mean) ** 2, 0) / n;
  const spread = Math.sqrt(variance);

  // A thin sample or an erratic history widens the band.
  const samplePenalty = n >= MIN_RUNS_FOR_PREDICTION ? 0 : (MIN_RUNS_FOR_PREDICTION - n) * 4;
  const band = Math.min(10, Math.max(1, spread / 4 + samplePenalty));

  const mid = toMark(weighted);
  return {
    mid,
    low: Math.max(0, Math.round((toMark(weighted) - band) * 10) / 10),
    high: Math.min(target, Math.round((toMark(weighted) + band) * 10) / 10),
    sampleSize: n,
    reliable: n >= MIN_RUNS_FOR_PREDICTION,
  };
}

/**
 * Spaced-repetition intervals in days. A clean answer walks up the ladder; a
 * miss always returns to the first rung.
 *
 * Presets differ in how much they assume: `relaxed` brings questions back
 * sooner for students who would rather see one again than forget it,
 * `intensive` holds off longest once the answer is consistently clean.
 */
export const REVIEW_PRESETS = {
  intensive: { id: "intensive" as const, ladder: [1, 2, 4, 9, 21] },
  standard: { id: "standard" as const, ladder: [1, 3, 7, 16, 35] },
  relaxed: { id: "relaxed" as const, ladder: [1, 4, 10, 24, 60] },
};

export type ReviewPresetId = keyof typeof REVIEW_PRESETS;

const DEFAULT_LADDER = REVIEW_PRESETS.standard.ladder;

export function isReviewPreset(id: unknown): id is ReviewPresetId {
  return typeof id === "string" && id in REVIEW_PRESETS;
}

/**
 * Days until this question comes back.
 *
 * `streak` is the run of clean answers. A miss resets it, and the item returns
 * at the first rung — relearning always starts from the bottom.
 */
export function reviewIntervalDays(
  streak: number,
  wasCorrect: boolean,
  preset: ReviewPresetId = "standard",
): number {
  const ladder = REVIEW_PRESETS[preset]?.ladder ?? DEFAULT_LADDER;
  if (!wasCorrect) return ladder[0];
  const step = Math.min(Math.max(streak - 1, 0), ladder.length - 1);
  return ladder[step];
    }
