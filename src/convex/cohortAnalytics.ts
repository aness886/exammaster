/**
 * Cohort analytics rules for the admin side: how the whole student body
 * performs per module and per paper, and — the genuinely useful part — where a
 * question's *labelled* difficulty disagrees with how students actually answer
 * it.
 *
 * That disagreement is the signal that a key is wrong. A question marked
 * "easy" that 20% of students get right is not a hard question; it is almost
 * certainly a bad answer key. These functions are pure so that judgement is
 * unit tested rather than eyeballed.
 */

export type PerQuestionResult = {
  attempts: number;
  correct: number;
  /** As labelled by the admin in the editor. */
  difficulty: "easy" | "medium" | "hard";
};

export type GroupBreakdown = {
  /** Module id, or paper id when there is no module. */
  key: string;
  title: string;
  yearTitle: string;
  questions: number;
  attempts: number;
  correct: number;
  /** Share graded correct, 0–100. Null when nobody has sat it. */
  successRate: number | null;
  /** Label averaging the difficulty the admin assigned. */
  avgDifficulty: "easy" | "medium" | "hard";
  /** The gap that matters: label vs reality, in points. */
  difficultyGap: number | null;
  /** Highest-volume groups first — where fixing questions pays off. */
  volumeRank: number;
};

/** Midpoint of each difficulty label, used to average them numerically. */
const DIFFICULTY_SCORE = { easy: 1, medium: 2, hard: 3 } as const;

/**
 * Below this many graded attempts a rate is noise, so it is not reported.
 * A single student answering one question wrong is not evidence about a paper.
 */
export const MIN_ATTEMPTS_FOR_RATE = 3;

/**
 * Collapse per-question results into per-module (and ungrouped paper)
 * breakdowns, ranked by how many answers each one carries.
 *
 * Ranking by volume rather than by failure rate is deliberate: fixing the
 * module 90% of the cohort gets wrong but nobody has sat matters far less than
 * fixing the one everyone attempts and half fail.
 */
export function buildCohortBreakdown(groups: {
  key: string;
  title: string;
  yearTitle?: string;
  /** Per-question results belonging to this group. */
  results: PerQuestionResult[];
}[]): GroupBreakdown[] {
  const rows = groups.map((g) => {
    const attempts = g.results.reduce((s, r) => s + r.attempts, 0);
    const correct = g.results.reduce((s, r) => s + r.correct, 0);
    const rate = attempts >= MIN_ATTEMPTS_FOR_RATE ? (correct / attempts) * 100 : null;

    // Average the labels so a group reads as "mostly hard", not a sum.
    const labelTotal = g.results.reduce((s, r) => s + DIFFICULTY_SCORE[r.difficulty], 0);
    const labelAvg = g.results.length ? labelTotal / g.results.length : 2;
    const avgDifficulty =
      labelAvg < 1.5 ? "easy" : labelAvg < 2.5 ? "medium" : "hard";

    return {
      key: g.key,
      title: g.title,
      yearTitle: g.yearTitle ?? "",
      questions: g.results.length,
      attempts,
      correct,
      successRate: rate === null ? null : Math.round(rate),
      avgDifficulty,
      // Only meaningful once a rate is trustworthy.
      difficultyGap:
        rate === null ? null : Math.round(Math.abs(labelAvg - (rate / 100) * 3) * 10) / 10,
      volumeRank: 0,
    } satisfies GroupBreakdown;
  });

  return rows
    .sort((a, b) => b.attempts - a.attempts)
    .map((r, i) => ({ ...r, volumeRank: i }));
}

export type Mislabelled = {
  questionId: string;
  examTitle: string;
  prompt: string;
  difficulty: "easy" | "medium" | "hard";
  attempts: number;
  successRate: number;
  /** How far the label and the result disagree, in points. */
  gap: number;
  verdict: "tooEasy" | "tooHard";
};

/**
 * Questions whose results contradict their label badly enough to look like a
 * bad key rather than a hard paper.
 *
 * A question labelled `easy` that nearly everyone misses is the strongest
 * signal there is, so `tooEasy` is caught far more aggressively than
 * `tooHard` — genuinely hard questions exist and mislabelling them upward is
 * not a content bug.
 */
export function findMislabelled(
  items: {
    questionId: string;
    examTitle: string;
    prompt: string;
    difficulty: "easy" | "medium" | "hard";
    attempts: number;
    correct: number;
  }[],
  opts: { minAttempts?: number; easyThreshold?: number; hardThreshold?: number } = {},
): Mislabelled[] {
  const minAttempts = opts.minAttempts ?? MIN_ATTEMPTS_FOR_RATE;
  // Share correct below which an "easy" item is suspect.
  const easyThreshold = opts.easyThreshold ?? 0.6;
  // Share correct below which a "hard" item becomes implausible.
  const hardThreshold = opts.hardThreshold ?? 0.15;

  const out: Mislabelled[] = [];
  for (const it of items) {
    if (it.attempts < minAttempts) continue;
    const rate = it.correct / it.attempts;
    const successRate = Math.round(rate * 100);

    // Expected share correct if the label were accurate.
    const expected =
      it.difficulty === "easy" ? 0.9 : it.difficulty === "medium" ? 0.65 : 0.35;
    const gap = Math.round((expected - rate) * 100);

    const verdict =
      it.difficulty === "easy" && rate < easyThreshold
        ? "tooEasy"
        : it.difficulty === "hard" && rate < hardThreshold
          ? "tooHard"
          : null;
    if (verdict === null) continue;

    out.push({
      questionId: it.questionId,
      examTitle: it.examTitle,
      prompt: it.prompt,
      difficulty: it.difficulty,
      attempts: it.attempts,
      successRate,
      gap,
      verdict,
    });
  }

  // Biggest disagreement first — those are the keys most worth checking.
  return out.sort((a, b) => b.gap - a.gap);
  }
