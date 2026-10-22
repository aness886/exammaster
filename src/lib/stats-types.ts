/**
 * Shapes returned by the stats queries in `src/convex/stats.ts`.
 *
 * Kept in one place so the backend and the stats UI can never drift apart:
 * the query's inferred return type is checked against these.
 */

/**
 * Per-student study analytics, shared by the student's own record and the
 * admin's view of that student.
 */
export type StudyInsights = {
  /** Modules ranked worst-first by how much the student is getting wrong. */
  weakTopics: {
    moduleId: string;
    title: string;
    yearTitle?: string;
    /** Average score across runs, 0-100. */
    pct: number;
    runs: number;
    misses?: number;
    answered?: number;
    rank: number;
    /** Share of questions missed, 0-100. Null when unknown. */
    missRate: number | null;
    /** Room left to gain, in points out of 100. */
    headroom: number;
    /** False on a single run, when the mean means little. */
    confident: boolean;
  }[];
  /** Recent-form mark estimate on the /20 scale. */
  prediction: {
    mid: number;
    low: number;
    high: number;
    sampleSize: number;
    /** False until there are enough graded runs to mean anything. */
    reliable: boolean;
  };
};

export type StudentStats = StudyInsights & {
  user: {
    _id: string;
    name: string;
    email: string;
    hasPass: boolean;
    accessUntil: number | null;
    streak: number;
    activeDays: number;
    active7: number;
    active30: number;
  };
  totals: {
    attempts: number;
    questionsAnswered: number;
    questionsCorrect: number;
    accuracy: number;
    avgScore: number;
    bestScore: number;
    passRate: number;
    passed: number;
    examRuns: number;
    practiceRuns: number;
    timeMs: number;
    avgDurationMs: number;
    distinctExams: number;
    lastAt: number | null;
  };
  confidence: {
    sure: number | null;
    guess: number | null;
    sureSeen: number;
    guessSeen: number;
  };
  history: {
    attemptId: string;
    examId: string;
    examTitle: string;
    moduleTitle: string;
    at: number;
    pct: number;
    mark20: number;
    mode: string;
    durationMs: number;
    total: number;
  }[];
  byExam: {
    examId: string;
    title: string;
    moduleTitle: string;
    passMark: number;
    attempts: number;
    avgPct: number;
    avgMark: number | null;
    bestPct: number;
    bestMark: number | null;
    passRate: number | null;
    timeMs: number;
    lastAt: number;
  }[];
  byTopic: { tag: string; seen: number; correct: number; accuracy: number }[];
  byDifficulty: { level: string; seen: number; accuracy: number }[];
  weakestQuestions: { prompt: string; seen: number; correct: number; accuracy: number }[];
  daily: { day: number; attempts: number; avgPct: number; minutes: number }[];
  /** Per-module mastery breakdown, weakest first (average score across runs). */
  mastery: {
    moduleId: string;
    title: string;
    yearTitle?: string;
    pct: number;
    runs: number;
  }[];
};

export type CohortStats = {
  totals: {
    students: number;
    withPass: number;
    active7: number;
    active30: number;
    neverPractised: number;
    paidNoPractice: number;
    attempts: number;
    questionsAnswered: number;
    accuracy: number;
    avgScore: number;
    avgMark: number;
    passRate: number;
    attemptsPerStudent: number;
    timeMs: number;
    contentExams: number;
  };
  distribution: { label: string; count: number }[];
  daily: { day: number; attempts: number; students: number; avgPct: number }[];
  byExam: {
    examId: string;
    title: string;
    moduleTitle: string;
    attempts: number;
    students: number;
    avgPct: number;
    passRate: number | null;
    avgMinutes: number;
    lastAt: number;
  }[];
  byModule: { title: string; attempts: number; avgPct: number }[];
  hardestQuestions: { prompt: string; seen: number; accuracy: number }[];
  easiestQuestions: { prompt: string; seen: number; accuracy: number }[];
  students: {
    _id: string;
    name: string;
    email: string;
    hasPass: boolean;
    attempts: number;
    questions: number;
    accuracy: number | null;
    avgScore: number | null;
    bestMark: number | null;
    lastAt: number | null;
    joinedAt: number;
  }[];
};
