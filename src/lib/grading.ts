/**
 * Correction systems: the rule that turns a student's selected options into a
 * fraction of the question's share (0..1).
 *
 * Kept pure and dependency-free so the Convex grader (src/convex/quality.ts),
 * the client-side practice feedback (src/pages/TakeExam.tsx) and the unit tests
 * (tests/convex/grading.test.ts) all grade with exactly the same code.
 *
 * A paper of N questions is worth 20 points, so each question is worth 20/N;
 * `earned` here is the fraction of that share the student keeps.
 */

export type GradingMode =
  | "strict"
  | "partial"
  | "negative"
  | "all_or_nothing"
  | "general";

export const GRADING_MODES: readonly GradingMode[] = [
  "strict",
  "partial",
  "negative",
  "all_or_nothing",
  "general",
] as const;

export function isGradingMode(value: unknown): value is GradingMode {
  return (
    typeof value === "string" && (GRADING_MODES as readonly string[]).includes(value)
  );
}

/** Anything gradeable: a stored question doc or a client-built stand-in. */
export type GradableQuestion = {
  options: readonly unknown[];
  multi?: boolean;
  correctIndex: number;
  correctIndexes?: number[];
  /** Per-question correction override; absent = inherit the paper's mode. */
  gradingMode?: GradingMode;
};

export type GradeResult = {
  earned: number;
  status: "correct" | "partial" | "wrong" | "unanswered";
};

/** The set of correct option indexes (single-answer falls back to correctIndex). */
export function correctSet(
  q: Pick<GradableQuestion, "multi" | "correctIndex" | "correctIndexes">,
): Set<number> {
  if (q.multi && q.correctIndexes && q.correctIndexes.length > 0) {
    return new Set(q.correctIndexes);
  }
  return new Set([q.correctIndex]);
}

/**
 * The correction system that grades this question: the question's own setting
 * when it has one, otherwise the caller's fallback (the paper's mode).
 * Defaults to `partial` so a bare question grades the same as legacy papers.
 */
export function questionGradingMode(
  q: Pick<GradableQuestion, "gradingMode">,
  fallback: GradingMode = "partial",
): GradingMode {
  return q.gradingMode ?? fallback;
}

/**
 * Grade one question as a fraction of its share.
 *
 * - `strict` / `all_or_nothing`: the chosen set must match the key exactly;
 *   one missing or one extra option loses the whole point.
 * - `partial`: every correct option carries key.size of the share and wrong
 *   options are ignored.
 * - `negative`: like partial, but each wrong option cancels `penalty` correct
 *   options (faculty rule; 1 = one correct option). Clamped to 0.
 * - `general`: (correct selected − wrong selected) / number of correct options,
 *   clamped to 0.
 *
 * `penalty` only applies to `negative` mode; it defaults to 1.
 */
export function gradeQuestion(
  q: GradableQuestion,
  selected: readonly number[],
  mode: GradingMode,
  penalty = 1,
): GradeResult {
  const key = correctSet(q);
  // Out-of-range indexes (legacy/corrupt data) never count as a selection.
  const optionCount = q.options.length;
  const chosen = new Set(
    selected.filter((c) => Number.isInteger(c) && c >= 0 && c < optionCount),
  );
  if (chosen.size === 0) return { earned: 0, status: "unanswered" };

  let hit = 0;
  let wrong = 0;
  for (const c of chosen) {
    if (key.has(c)) hit += 1;
    else wrong += 1;
  }

  const denominator = Math.max(1, key.size);
  let earned: number;
  switch (mode) {
    case "strict":
    case "all_or_nothing":
      earned = wrong === 0 && hit === key.size ? 1 : 0;
      break;
    case "partial":
      earned = hit / denominator;
      break;
    case "negative":
      earned = (hit - wrong * Math.max(0, penalty)) / denominator;
      break;
    case "general":
      earned = (hit - wrong) / denominator;
      break;
  }
  earned = Math.max(0, Math.min(1, earned));

  return {
    earned,
    status: earned >= 1 ? "correct" : earned > 0 ? "partial" : "wrong",
  };
}
