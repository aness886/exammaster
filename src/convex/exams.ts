import { getAuthUserId } from "@convex-dev/auth/server";
import type { Auth } from "convex/server";
import { query, mutation, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";

const examFields = {
  title: v.string(),
  subject: v.optional(v.string()),
  durationMinutes: v.number(),
  questions: v.array(
    v.object({
      prompt: v.string(),
      options: v.array(v.string()),
      correctIndex: v.number(),
      explanation: v.optional(v.string()),
    }),
  ),
};

// ---------------------------------------------------------------- helpers

/** Doc for the signed-in user, or null when signed out. */
async function currentUserDoc(ctx: { auth: Auth; db: any }) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) return null;
  const user = await ctx.db.get(userId);
  if (!user) return null;
  return { userId, user };
}

/** Does this user hold an unexpired semester pass (or is admin)? */
export function hasActiveAccess(user: any, now = Date.now()): boolean {
  if (user?.appRole === "admin") return true;
  return typeof user?.accessUntil === "number" && user.accessUntil > now;
}

// ---------------------------------------------------------------- exams

/** Exams visible to the caller: admins see all, students see published ones. */
export const listExams = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me) return [];
    const isAdmin = me.user.appRole === "admin";
    const all = await ctx.db.query("exams").order("desc").collect();
    const live = all.filter((e) => e.deletedAt === undefined);
    return isAdmin ? live : live.filter((e) => e.published !== false);
  },
});

/** One exam with questions. Students must hold an active pass to view it. */
export const getExam = query({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const me = await currentUserDoc(ctx);
    if (!me) return null;
    const exam = await ctx.db.get(examId);
    if (!exam) return null;
    const isAdmin = me.user.appRole === "admin";
    if (!isAdmin && (exam.published === false || exam.deletedAt !== undefined)) return null;
    // Answer keys are withheld from students until their attempt is graded;
    // students need an active pass to even load the exam.
    if (!isAdmin && !hasActiveAccess(me.user)) return { locked: true as const };
    const questions = await ctx.db
      .query("questions")
      .withIndex("by_exam", (q) => q.eq("examId", examId))
      .order("asc")
      .collect();
    const live = questions.filter((q) => q.deletedAt === undefined);
    // Admins see trashed questions too, flagged, so the trash can be reviewed
    // in place; students only ever see live ones.
    return {
      exam,
      questions: isAdmin ? questions : live,
      isAdmin,
    };
  },
});

/** Create an exam (admin only). moduleId/kind/settings come from the module page. */
export const createExam = mutation({
  args: {
    ...examFields,
    moduleId: v.optional(v.id("modules")),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"), v.literal("legacy"))),
    settings: v.optional(
      v.object({
        viewMode: v.optional(v.union(v.literal("slide"), v.literal("list"))),
        timerEnabled: v.optional(v.boolean()),
        shuffleQuestions: v.optional(v.boolean()),
        shuffleOptions: v.optional(v.boolean()),
        randomCount: v.optional(v.number()),
        instantFeedback: v.optional(v.boolean()),
        gradingMode: v.optional(
          v.union(v.literal("strict"), v.literal("partial"), v.literal("negative")),
        ),
        penalty: v.optional(v.number()),
        passMark: v.optional(v.number()),
      }),
    ),
  },
  handler: async (ctx, { title, subject, durationMinutes, questions, moduleId, kind, settings }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") {
      throw new Error("Only the admin can upload exams.");
    }
    if (questions.length === 0) throw new Error("An exam needs at least one question");

    let yearId: Id<"years"> | undefined;
    if (moduleId) {
      const mod = await ctx.db.get(moduleId);
      yearId = mod?.yearId;
    }

    const examId = await ctx.db.insert("exams", {
      title: title.trim(),
      subject: subject?.trim() || undefined,
      durationMinutes,
      questionCount: questions.length,
      published: true,
      moduleId,
      yearId,
      kind: moduleId ? (kind ?? "exam") : "legacy",
      settings,
    });
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      await ctx.db.insert("questions", {
        examId,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      });
    }
    return examId;
  },
});

/**
 * Soft-delete an exam (admin only): hidden from students immediately,
 * restorable from the trash for 30 days.
 */
export const trashExam = mutation({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") {
      throw new Error("Only the admin can delete exams.");
    }
    const exam = await ctx.db.get(examId);
    if (!exam) throw new Error("Exam not found");
    if (exam.deletedAt !== undefined) return;
    await ctx.db.patch(examId, { deletedAt: Date.now(), published: false });
  },
});

/** Restore a soft-deleted exam (admin only). */
export const restoreExam = mutation({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") {
      throw new Error("Only the admin can restore exams.");
    }
    await ctx.db.patch(examId, { deletedAt: undefined });
  },
});

/** Soft-delete a single question (admin only). */
export const trashQuestion = mutation({
  args: { questionId: v.id("questions") },
  handler: async (ctx, { questionId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can delete questions.");
    const q = await ctx.db.get(questionId);
    if (!q) return;
    await ctx.db.patch(questionId, { deletedAt: Date.now() });
    const remaining = (await ctx.db
      .query("questions")
      .withIndex("by_exam", (x) => x.eq("examId", q.examId))
      .collect()
    ).filter((x) => x.deletedAt === undefined).length;
    await ctx.db.patch(q.examId, { questionCount: remaining });
  },
});

/** Restore a soft-deleted question (admin only). */
export const restoreQuestion = mutation({
  args: { questionId: v.id("questions") },
  handler: async (ctx, { questionId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can restore questions.");
    const q = await ctx.db.get(questionId);
    if (!q) return;
    await ctx.db.patch(questionId, { deletedAt: undefined });
    const remaining = (await ctx.db
      .query("questions")
      .withIndex("by_exam", (x) => x.eq("examId", q.examId))
      .collect()
    ).filter((x) => x.deletedAt === undefined).length;
    await ctx.db.patch(q.examId, { questionCount: remaining });
  },
});

/** Permanently delete one trashed question (admin only). */
export const purgeQuestion = mutation({
  args: { questionId: v.id("questions") },
  handler: async (ctx, { questionId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can delete questions.");
    await ctx.db.delete(questionId);
  },
});

/** Trashed questions across every exam (admin only, last 30 days). */
export const listTrashedQuestions = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") return [];
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const trashed = (await ctx.db.query("questions").collect()).filter(
      (q) => typeof q.deletedAt === "number" && q.deletedAt > cutoff,
    );
    const examIds = [...new Set(trashed.map((q) => q.examId))];
    const exams = await Promise.all(examIds.map((id) => ctx.db.get(id)));
    const title = new Map(examIds.map((id, i) => [id as string, exams[i]?.title ?? "—"]));
    return trashed
      .map((q) => ({
        _id: q._id,
        examId: q.examId,
        examTitle: title.get(q.examId as string) ?? "—",
        prompt: q.prompt,
        deletedAt: q.deletedAt ?? 0,
      }))
      .sort((a, b) => b.deletedAt - a.deletedAt)
      .slice(0, 200);
  },
});

/** Trash contents (admin only): exams deleted within the last 30 days. */
export const listTrashedExams = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") return [];
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const all = await ctx.db.query("exams").collect();
    return all
      .filter((e) => typeof e.deletedAt === "number" && e.deletedAt > cutoff)
      .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
  },
});

/** Delete an exam (admin only). */
export const removeExam = mutation({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") {
      throw new Error("Only the admin can delete exams.");
    }
    for (const q of await ctx.db
      .query("questions")
      .withIndex("by_exam", (x) => x.eq("examId", examId))
      .collect()) {
      await ctx.db.delete(q._id);
    }
    for (const a of await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (x) => x.eq("examId", examId))
      .collect()) {
      await ctx.db.delete(a._id);
    }
    await ctx.db.delete(examId);
  },
});

/** Publish / unpublish an exam (admin only). */
export const setExamPublished = mutation({
  args: { examId: v.id("exams"), published: v.boolean() },
  handler: async (ctx, { examId, published }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") {
      throw new Error("Only the admin can publish exams.");
    }
    await ctx.db.patch(examId, { published });
  },
});

// ---------------------------------------------------------------- attempts

/** All of the caller's finished attempts, newest first. */
export const listMyAttempts = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const attempts = await ctx.db
      .query("attempts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
    return attempts.filter((a) => a.status === "submitted");
  },
});

/**
 * Start (or resume) an in-progress attempt. Students need an active pass.
 * Resuming keeps the original endsAt so a refresh doesn't hand back time.
 *
 * The question sequence is snapshotted here: shuffle and random-N settings are
 * baked into attempt.questionIds so the attempt is stable across refreshes and
 * later exam edits. `questionIds` (retry-wrong) restricts the run to a subset
 * of this exam's questions.
 */
export const startAttempt = mutation({
  args: {
    examId: v.id("exams"),
    questionIds: v.optional(v.array(v.id("questions"))),
    // "practice" runs untimed with instant feedback; "exam" is the real thing.
    mode: v.optional(v.union(v.literal("exam"), v.literal("practice"))),
    // Start-screen choices: how the paper is laid out and how time is measured.
    viewMode: v.optional(v.union(v.literal("slide"), v.literal("list"))),
    timeMode: v.optional(v.union(v.literal("countdown"), v.literal("stopwatch"))),
    limitMinutes: v.optional(v.number()),
  },
  handler: async (ctx, { examId, questionIds, mode, viewMode, timeMode, limitMinutes }) => {
    const me = await currentUserDoc(ctx);
    if (!me) throw new Error("Not signed in");
    if (!hasActiveAccess(me.user)) {
      throw new Error("Your semester pass has expired or hasn't been purchased yet.");
    }
    const exam = await ctx.db.get(examId);
    if (!exam || exam.published === false || exam.deletedAt !== undefined) {
      throw new Error("Exam not found");
    }
    const settings = exam.settings ?? {};
    const runMode = mode ?? "exam";

    // Start-screen choices, resolved once and snapshotted on the attempt.
    const chosenView = viewMode ?? settings.viewMode ?? "slide";
    const untimedBySetup = runMode === "practice" || settings.timerEnabled === false;
    const chosenTime: "countdown" | "stopwatch" = untimedBySetup
      ? "stopwatch"
      : (timeMode ?? "countdown");
    const chosenLimit =
      untimedBySetup || chosenTime === "stopwatch"
        ? undefined
        : Math.max(1, Math.min(600, Math.round(limitMinutes ?? exam.durationMinutes)));

    // A student may retake; take the latest attempt for this exam+user.
    // A retry-wrong run (explicit questionIds) always starts fresh instead of
    // resuming an unrelated in-progress attempt. Also start fresh when the
    // snapshotted questions no longer all exist (the editor re-creates question
    // docs on save, which would otherwise crash the resumed attempt), and when
    // the student switches between exam and practice mode mid-run.
    const existing = await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (q) => q.eq("examId", examId).eq("userId", me.userId))
      .order("desc")
      .first();
    const sameMode = (existing?.mode ?? "exam") === runMode;
    // A run is only resumed when the student picked the same layout and clock;
    // changing either on the start screen starts a fresh attempt.
    const sameSetup =
      (existing?.viewMode ?? "slide") === chosenView &&
      (existing?.timeMode ?? "countdown") === chosenTime;
    // Never resume a run that already carries grading data — otherwise the
    // student would come back to a paper whose answers are revealed.
    const ungraded =
      existing !== null &&
      existing !== undefined &&
      existing.submittedAt === undefined &&
      (existing.perQuestion?.length ?? 0) === 0;
    if (
      !questionIds &&
      existing &&
      existing.status === "in_progress" &&
      existing.endsAt > Date.now() &&
      sameMode &&
      sameSetup &&
      ungraded
    ) {
      const snapshot = existing.questionIds ?? [];
      let stillValid = snapshot.length > 0;
      for (const id of snapshot) {
        if (!(await ctx.db.get(id))) {
          stillValid = false;
          break;
        }
      }
      if (stillValid) return existing._id;
    }

    let qs: Doc<"questions">[];
    if (questionIds && questionIds.length > 0) {
      const wanted = new Set<string>(questionIds);
      const all = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", examId))
        .collect();
      qs = all.filter((q) => wanted.has(q._id) && q.deletedAt === undefined);
    } else {
      qs = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", examId))
        .order("asc")
        .collect();
      qs = qs.filter((q) => q.deletedAt === undefined);
      if (settings.randomCount && settings.randomCount > 0 && settings.randomCount < qs.length) {
        qs = shuffle(qs).slice(0, settings.randomCount);
      } else if (settings.shuffleQuestions) {
        qs = shuffle(qs);
      }
    }

    const now = Date.now();
    // Practice mode and "timer off" both mean effectively unlimited (24h window
    // as a safety net). Sectioned exams use per-section hard clocks in exam
    // mode; in practice mode sections are advisory only.
    const untimed = runMode === "practice" || settings.timerEnabled === false;
    const sections = (exam.sections ?? []).filter((s) => s.count > 0 && s.minutes > 0);
    const sectioned =
      runMode === "exam" && !untimed && chosenTime === "countdown" && sections.length > 0;

    let sectionPlan: { title: string; count: number; endsAt: number }[] | undefined;
    let endsAt: number;
    if (sectioned) {
      sectionPlan = [];
      let cursor = now;
      for (const s of sections) {
        cursor += s.minutes * 60_000;
        sectionPlan.push({ title: s.title, count: s.count, endsAt: cursor });
      }
      endsAt = cursor;
    } else {
      const durationMs = untimed || chosenTime === "stopwatch"
        ? 24 * 60 * 60 * 1000
        : (chosenLimit ?? exam.durationMinutes) * 60_000;
      endsAt = now + durationMs;
    }

    return await ctx.db.insert("attempts", {
      examId,
      userId: me.userId,
      status: "in_progress",
      startedAt: now,
      endsAt,
      answers: new Array(qs.length).fill(null),
      questionIds: qs.map((q) => q._id),
      answerSets: qs.map(() => [] as number[]),
      mode: runMode,
      viewMode: chosenView,
      timeMode: chosenTime,
      limitMinutes: chosenLimit,
      pausedMs: 0,
      sectionPlan,
      sectionIndex: sectioned ? 0 : undefined,
    });
  },
});

/**
 * Stopwatch pause: the clock freezes and, until the student resumes, answers
 * are rejected (enforced here as well as in the UI so it can't be bypassed).
 */
export const pauseAttempt = mutation({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) throw new Error("Attempt not found");
    if (attempt.status !== "in_progress") return;
    if (attempt.timeMode !== "stopwatch") throw new Error("Only the stopwatch can be paused.");
    if (attempt.pausedAt !== undefined) return;
    await ctx.db.patch(attemptId, { pausedAt: Date.now() });
  },
});

/** Resume the stopwatch, banking the paused time so it isn't counted. */
export const resumeAttempt = mutation({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) throw new Error("Attempt not found");
    if (attempt.status !== "in_progress") return;
    if (attempt.pausedAt === undefined) return;
    await ctx.db.patch(attemptId, {
      pausedAt: undefined,
      pausedMs: (attempt.pausedMs ?? 0) + (Date.now() - attempt.pausedAt),
    });
  },
});

/**
 * Record how sure the student felt about each answer ("sure" / "guess") so
 * review can separate knowledge from luck. Sparse: only touched indexes are
 * stored.
 */
export const saveConfidence = mutation({
  args: {
    attemptId: v.id("attempts"),
    index: v.number(),
    confidence: v.union(v.literal("sure"), v.literal("guess")),
  },
  handler: async (ctx, { attemptId, index, confidence }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) throw new Error("Attempt not found");
    if (attempt.status !== "in_progress") return;
    if (index < 0 || index >= attempt.answers.length) throw new Error("Bad question index");

    const len = attempt.answers.length;
    const next: ("sure" | "guess" | null)[] = Array.from(
      { length: len },
      (_, i) => attempt.confidence?.[i] ?? null,
    );
    next[index] = confidence;
    await ctx.db.patch(attemptId, { confidence: next as ("sure" | "guess")[] });
  },
});

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const getAttempt = query({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) return null;
    return attempt;
  },
});

export const saveAnswer = mutation({
  args: {
    attemptId: v.id("attempts"),
    index: v.number(),
    choice: v.optional(v.union(v.number(), v.null())), // single-answer selection
    choices: v.optional(v.array(v.number())), // multi-answer selection
  },
  handler: async (ctx, { attemptId, index, choice, choices }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) throw new Error("Attempt not found");
    if (attempt.status !== "in_progress") return;
    // Stopwatch pause freezes answering, not just the clock.
    if (attempt.pausedAt !== undefined) throw new Error("Resume the timer to answer.");
    if (index < 0 || index >= attempt.answers.length) throw new Error("Bad question index");

    const questionIds = attempt.questionIds ?? [];
    const question = questionIds.length ? await ctx.db.get(questionIds[index]) : null;
    const isMulti = question?.multi === true;

    const answers = [...attempt.answers];
    const answerSets = [...(attempt.answerSets ?? attempt.answers.map(() => [] as number[]))];

    if (isMulti) {
      // Multi-answer: store the sorted set of selected options.
      const set = Array.from(
        new Set(choices ?? (choice != null ? [choice] : [])),
      ).sort((a, b) => a - b);
      answerSets[index] = set;
      answers[index] = set.length === 0 ? null : set.length === 1 ? set[0] : -1;
      // -1 encodes "multiple selected" for legacy single-value readers.
    } else {
      const c = choice === undefined ? (choices && choices.length > 0 ? choices[0] : null) : choice;
      answers[index] = c;
      answerSets[index] = c == null ? [] : [c];
    }

    await ctx.db.patch(attemptId, { answers, answerSets });
  },
});

const DEFAULT_POINTS = 1;

/** Correct option indexes of a question (handles multi-answer). */
function correctSet(q: Doc<"questions">): Set<number> {
  if (q.multi && q.correctIndexes && q.correctIndexes.length > 0) {
    return new Set(q.correctIndexes);
  }
  return new Set([q.correctIndex]);
}

/**
 * Grade one question under the exam's grading mode. Returns the fraction of
 * the question's points earned (0..1), clamped at 0 (never negative overall).
 *
 * - strict: full point only if the selected set exactly matches the correct set.
 * - partial (default): correct ∩ wrong − wrong selected, over total correct,
 *   clamped to [0,1]. Single-answer questions degrade to right/wrong.
 * - negative: like partial but each wrong option costs an extra configurable
 *   penalty fraction; still floored at 0.
 */
function gradeQuestion(
  q: Doc<"questions">,
  selected: number[],
  mode: "strict" | "partial" | "negative",
  penalty: number,
): { earned: number; status: "correct" | "partial" | "wrong" | "unanswered" } {
  const key = correctSet(q);
  const chosen = new Set(selected.filter((c) => c >= 0 && c < q.options.length));
  if (chosen.size === 0) return { earned: 0, status: "unanswered" };

  let earned: number;
  if (mode === "strict") {
    const exact =
      chosen.size === key.size && [...chosen].every((c) => key.has(c));
    earned = exact ? 1 : 0;
  } else {
    let hit = 0;
    let miss = 0;
    for (const c of chosen) key.has(c) ? hit++ : miss++;
    earned = (hit - miss) / key.size;
    if (mode === "negative" && miss > 0) {
      earned -= miss * penalty;
    }
  }
  earned = Math.max(0, Math.min(1, earned));
  return {
    earned,
    status: earned >= 1 ? "correct" : earned > 0 ? "partial" : "wrong",
  };
}

export const submitAttempt = mutation({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) throw new Error("Attempt not found");
    if (attempt.status === "submitted") return;

    const exam = await ctx.db.get(attempt.examId);
    const settings = exam?.settings ?? {};
    const mode = settings.gradingMode ?? "partial";
    const penalty = typeof settings.penalty === "number" ? settings.penalty : 0;

    // Load the exact question snapshot taken at start (stable even if the
    // exam is edited later).
    const qIds = attempt.questionIds ?? [];
    const questions: Doc<"questions">[] = [];
    for (const id of qIds) {
      const q = await ctx.db.get(id);
      if (q) questions.push(q);
    }
    // Legacy attempts without a snapshot (or with every question deleted):
    // fall back to the exam's current questions.
    if (questions.length === 0) {
      const fallback = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", attempt.examId))
        .order("asc")
        .collect();
      questions.push(...fallback);
    }

    const sets = attempt.answerSets ?? attempt.answers.map((a) => (a == null ? [] : [a]));

    let earnedPoints = 0;
    let totalPoints = 0;
    const perQuestion: { earned: number; status: "correct" | "partial" | "wrong" | "unanswered" }[] = [];
    const wrongQuestionIds: Id<"questions">[] = [];
    let correctCount = 0;

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const pts = typeof q.points === "number" && q.points > 0 ? q.points : DEFAULT_POINTS;
      totalPoints += pts;
      const { earned, status } = gradeQuestion(q, sets[i] ?? [], mode, penalty);
      earnedPoints += earned * pts;
      perQuestion.push({ earned, status });
      if (status === "correct") correctCount++;
      if (status === "wrong" || status === "partial") wrongQuestionIds.push(q._id);
    }

    const mark20 = totalPoints > 0 ? (earnedPoints / totalPoints) * 20 : 0;
    const pct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;

    await ctx.db.patch(attemptId, {
      status: "submitted",
      submittedAt: Date.now(),
      score: pct,
      perQuestion,
      totalPoints,
      earnedPoints,
      mark20: Math.round(mark20 * 100) / 100,
      wrongQuestionIds,
      mode: attempt.mode ?? "exam",
    });
    void correctCount;
  },
});

export const getResult = query({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) return null;
    const exam = await ctx.db.get(attempt.examId);
    if (!exam) return null;

    const qIds = attempt.questionIds ?? [];
    // Keep snapshot positions: deleted questions stay as null placeholders so
    // indexes stay aligned with answers / perQuestion. The UI skips nulls.
    const questions: (Doc<"questions"> | null)[] = await Promise.all(
      qIds.map((id) => ctx.db.get(id)),
    );
    if (questions.every((q) => q === null)) {
      const fallback = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", attempt.examId))
        .order("asc")
        .collect();
      return { attempt, exam, questions: fallback };
    }
    return { attempt, exam, questions };
  },
});

// ---------------------------------------------------------------- years & modules

/** All years in order, plus their modules — the home screen content tree. */
export const listYears = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me) return null;
    const years = await ctx.db.query("years").withIndex("by_order").order("asc").collect();
    const modules = await ctx.db.query("modules").collect();
    return years.map((y) => ({
      ...y,
      modules: modules
        .filter((m) => m.yearId === y._id)
        .sort((a, b) => a.order - b.order),
    }));
  },
});

export const createYear = mutation({
  args: { title: v.string() },
  handler: async (ctx, { title }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can add years.");
    const all = await ctx.db.query("years").collect();
    return await ctx.db.insert("years", { title: title.trim(), order: all.length });
  },
});

export const renameYear = mutation({
  args: { yearId: v.id("years"), title: v.string() },
  handler: async (ctx, { yearId, title }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can rename years.");
    await ctx.db.patch(yearId, { title: title.trim() });
  },
});

/** Delete a year, its modules and every exam under it (admin only). */
export const removeYear = mutation({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can delete years.");
    for (const m of await ctx.db
      .query("modules")
      .withIndex("by_year_id", (q) => q.eq("yearId", yearId))
      .collect()) {
      await removeExamCascade(ctx, m._id);
      await removeTermsCascade(ctx, m._id);
      await ctx.db.delete(m._id);
    }
    await ctx.db.delete(yearId);
  },
});

export const createModule = mutation({
  args: { yearId: v.id("years"), title: v.string() },
  handler: async (ctx, { yearId, title }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can add modules.");
    const all = await ctx.db
      .query("modules")
      .withIndex("by_year_id", (q) => q.eq("yearId", yearId))
      .collect();
    return await ctx.db.insert("modules", { yearId, title: title.trim(), order: all.length });
  },
});

export const renameModule = mutation({
  args: { moduleId: v.id("modules"), title: v.string() },
  handler: async (ctx, { moduleId, title }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can rename modules.");
    await ctx.db.patch(moduleId, { title: title.trim() });
  },
});

/** Delete a module and every lecture/exam under it (admin only). */
export const removeModule = mutation({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can delete modules.");
    await removeExamCascade(ctx, moduleId);
    await removeTermsCascade(ctx, moduleId);
    await ctx.db.delete(moduleId);
  },
});

// ---------------------------------------------------------------- terms

const TERM_KINDS = ["year", "semester", "trimester", "custom"] as const;

/**
 * Add a semester / trimester to a module. Modules in Algeria are taught either
 * yearly or split into semesters or trimestres, so the admin decides how many
 * terms a module has and names them ("Semestre 1", "Trimestre 2", …).
 */
export const createTerm = mutation({
  args: {
    moduleId: v.id("modules"),
    title: v.string(),
    kind: v.optional(v.union(...TERM_KINDS.map((k) => v.literal(k)))),
  },
  handler: async (ctx, { moduleId, title, kind }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can add terms.");
    const clean = title.trim();
    if (!clean) throw new Error("Term title is required.");
    const all = await ctx.db
      .query("terms")
      .withIndex("by_module", (q: any) => q.eq("moduleId", moduleId))
      .collect();
    return await ctx.db.insert("terms", {
      moduleId,
      title: clean,
      kind: kind ?? "custom",
      order: all.length,
    });
  },
});

/** Rename a term and/or change what kind of split it represents. */
export const updateTerm = mutation({
  args: {
    termId: v.id("terms"),
    title: v.optional(v.string()),
    kind: v.optional(v.union(...TERM_KINDS.map((k) => v.literal(k)))),
    order: v.optional(v.number()),
  },
  handler: async (ctx, { termId, title, kind, order }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can edit terms.");
    const patch: Record<string, unknown> = {};
    if (title !== undefined) {
      const clean = title.trim();
      if (!clean) throw new Error("Term title is required.");
      patch.title = clean;
    }
    if (kind !== undefined) patch.kind = kind;
    if (order !== undefined) patch.order = order;
    await ctx.db.patch(termId, patch);
  },
});

/** Delete a term; papers filed under it fall back to "no term". */
export const removeTerm = mutation({
  args: { termId: v.id("terms") },
  handler: async (ctx, { termId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can delete terms.");
    for (const exam of await ctx.db
      .query("exams")
      .filter((q: any) => q.eq(q.field("termId"), termId))
      .collect()) {
      await ctx.db.patch(exam._id, { termId: undefined });
    }
    await ctx.db.delete(termId);
  },
});

/** File a paper (or lecture) under a term of its module — null clears it. */
export const setExamTerm = mutation({
  args: { examId: v.id("exams"), termId: v.union(v.id("terms"), v.null()) },
  handler: async (ctx, { examId, termId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can file papers.");
    const exam = await ctx.db.get(examId);
    if (!exam) throw new Error("Exam not found");
    if (termId) {
      const term = await ctx.db.get(termId);
      if (!term || term.moduleId !== exam.moduleId) {
        throw new Error("That term belongs to a different module.");
      }
    }
    await ctx.db.patch(examId, { termId: termId ?? undefined });
  },
});

/** Delete every term of a module (helper). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function removeTermsCascade(ctx: any, moduleId: Id<"modules">) {
  for (const term of await ctx.db
    .query("terms")
    .withIndex("by_module", (q: any) => q.eq("moduleId", moduleId))
    .collect()) {
    await ctx.db.delete(term._id);
  }
}

/** Delete every exam under a module + questions + attempts (helper). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function removeExamCascade(ctx: any, moduleId: Id<"modules">) {
  const exams = await ctx.db
    .query("exams")
    .filter((q: any) => q.eq(q.field("moduleId"), moduleId))
    .collect();
  // Bookmarks and notes point at questions/exams; drop them with the content so
  // no dangling ids are left behind.
  for (const exam of exams) {
    for (const b of await ctx.db
      .query("bookmarks")
      .filter((q: any) => q.eq(q.field("examId"), exam._id))
      .collect()) {
      await ctx.db.delete(b._id);
    }
    for (const n of await ctx.db
      .query("questionNotes")
      .filter((q: any) => q.eq(q.field("examId"), exam._id))
      .collect()) {
      await ctx.db.delete(n._id);
    }
  }
  for (const exam of exams) {
    for (const q of await ctx.db
      .query("questions")
      .withIndex("by_exam", (x: any) => x.eq("examId", exam._id))
      .collect()) {
      await ctx.db.delete(q._id);
    }
    for (const a of await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (x: any) => x.eq("examId", exam._id))
      .collect()) {
      await ctx.db.delete(a._id);
    }
    await ctx.db.delete(exam._id);
  }
}

// ---------------------------------------------------------------- question editing

/**
 * Replace the entire question list of an exam (admin only). Used by the
 * question editor as a simple, atomic save.
 */
export const saveExamQuestions = mutation({
  args: {
    examId: v.id("exams"),
    questions: v.array(
      v.object({
        prompt: v.string(),
        options: v.array(v.string()),
        correctIndex: v.number(),
        correctIndexes: v.optional(v.array(v.number())),
        multi: v.optional(v.boolean()),
        explanation: v.optional(v.string()),
        difficulty: v.optional(v.union(v.literal("easy"), v.literal("medium"), v.literal("hard"))),
        points: v.optional(v.number()),
        tags: v.optional(v.array(v.string())),
      }),
    ),
  },
  handler: async (ctx, { examId, questions }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can edit questions.");
    const exam = await ctx.db.get(examId);
    if (!exam) throw new Error("Exam not found");

    for (const q of await ctx.db
      .query("questions")
      .withIndex("by_exam", (x) => x.eq("examId", examId))
      .collect()) {
      // Trashed questions survive an edit; only live ones are replaced.
      if (q.deletedAt !== undefined) continue;
      await ctx.db.delete(q._id);
    }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      await ctx.db.insert("questions", {
        examId,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.multi && q.correctIndexes && q.correctIndexes.length > 0 ? q.correctIndexes : undefined,
        multi: q.multi ?? undefined,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags && q.tags.length ? q.tags : undefined,
      });
    }
    await ctx.db.patch(examId, { questionCount: questions.length });
  },
});

/** Update exam settings from the module page (admin only). */
export const updateExamSettings = mutation({
  args: {
    examId: v.id("exams"),
    settings: v.object({
      viewMode: v.optional(v.union(v.literal("slide"), v.literal("list"))),
      timerEnabled: v.optional(v.boolean()),
      shuffleQuestions: v.optional(v.boolean()),
      shuffleOptions: v.optional(v.boolean()),
      randomCount: v.optional(v.number()),
      instantFeedback: v.optional(v.boolean()),
      gradingMode: v.optional(
        v.union(v.literal("strict"), v.literal("partial"), v.literal("negative")),
      ),
      penalty: v.optional(v.number()),
      passMark: v.optional(v.number()),
    }),
    // Timed section blocks (concours style). Total count must match the
    // exam's question count; empty/absent clears sections.
    sections: v.optional(
      v.array(
        v.object({
          title: v.string(),
          minutes: v.number(),
          count: v.number(),
        }),
      ),
    ),
  },
  handler: async (ctx, { examId, settings, sections }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can change settings.");
    await ctx.db.patch(examId, {
      settings,
      ...(sections !== undefined
        ? { sections: sections.length > 0 ? sections : undefined }
        : {}),
    });
  },
});

/**
 * Build an exam by pulling questions from the module's lectures — manual pick
 * (specific question ids) or random N per lecture.
 */
export const createExamFromLectures = mutation({
  args: {
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    // Either explicit question ids, or {perLecture} to sample N per lecture.
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");

    const lectures = await ctx.db
      .query("exams")
      .filter((q: any) => q.eq(q.field("moduleId"), moduleId))
      .collect();
    const lectureExams = lectures.filter((l: any) => l.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExams) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        // Fisher–Yates then take N.
        for (let i = qs.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [qs[i], qs[j]] = [qs[j], qs[i]];
        }
        picked.push(...qs.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");

    const examId = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      questionCount: picked.length,
      published: true,
      yearId: mod.yearId,
      moduleId,
      kind: kind ?? "exam",
      settings: { gradingMode: "partial", passMark: 10 },
    });
    for (let i = 0; i < picked.length; i++) {
      const src = picked[i];
      await ctx.db.insert("questions", {
        examId,
        order: i,
        prompt: src.prompt,
        options: src.options,
        correctIndex: src.correctIndex,
        correctIndexes: src.correctIndexes,
        multi: src.multi,
        explanation: src.explanation,
        difficulty: src.difficulty,
        points: src.points,
        tags: src.tags,
        lectureId: src.lectureId ?? undefined,
      });
    }
    return examId;
  },
});

/** One module with its lectures and exams, for the module page. */
export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await currentUserDoc(ctx);
    if (!me) return null;
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const isAdmin = me.user.appRole === "admin";
    const exams = await ctx.db
      .query("exams")
      .filter((q: any) => q.eq(q.field("moduleId"), moduleId))
      .collect();
    // Trashed papers are gone from the module for everyone: they stay
    // recoverable from the admin trash tab only.
    const live = exams.filter((e: any) => e.deletedAt === undefined);
    // Manual `order` first (admin drag & drop), newest-first as the fallback.
    const sorted = live.sort((a: any, b: any) => {
      const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
      const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
      if (ao !== bo) return ao - bo;
      return (b._creationTime ?? 0) - (a._creationTime ?? 0);
    });
    const visible = isAdmin ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q: any) => q.eq("moduleId", moduleId))
      .collect();
    return {
      module: mod,
      year,
      isAdmin,
      terms,
      lectures: visible.filter((e: any) => e.kind === "lecture"),
      exams: visible.filter((e: any) => e.kind !== "lecture"),
    };
  },
});

/** A year with its modules (breadcrumb + year page). */
export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await currentUserDoc(ctx);
    if (!me) return null;
    const year = await ctx.db.get(yearId);
    if (!year) return null;
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year_id", (q) => q.eq("yearId", yearId))
      .collect();
    return { year, modules: modules.sort((a, b) => a.order - b.order) };
  },
});

// ---------------------------------------------------------------- billing

/** The caller's access state, for gating the UI. */
export const getAccessState = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me) return { signedIn: false as const };
    const now = Date.now();
    const isAdmin = me.user.appRole === "admin";
    const accessUntil = me.user.accessUntil;
    return {
      signedIn: true as const,
      appRole: me.user.appRole ?? "student",
      isAdmin,
      hasAccess: isAdmin || (typeof accessUntil === "number" && accessUntil > now),
      accessUntil: accessUntil ?? null,
      name: me.user.name ?? null,
      email: me.user.email ?? null,
    };
  },
});

/** Record a pending payment when a Chargily checkout is created. */
export const recordPendingPayment = mutation({
  args: {
    chargilyCheckoutId: v.string(),
    amountPaid: v.number(),
    currency: v.string(),
    accessUntil: v.number(),
    seats: v.optional(v.number()),
  },
  handler: async (ctx, { chargilyCheckoutId, amountPaid, currency, accessUntil, seats }) => {
    const me = await currentUserDoc(ctx);
    if (!me) throw new Error("Not signed in");
    return await ctx.db.insert("payments", {
      userId: me.userId,
      chargilyCheckoutId,
      amountPaid,
      currency,
      paidAt: Date.now(),
      accessUntil,
      seats,
      status: "pending",
    });
  },
});

/**
 * Mark a payment paid and extend the buyer's access (called by the Chargily
 * webhook handler). Idempotent: re-deliveries are no-ops.
 */
export const fulfillPayment = internalMutation({
  args: {
    chargilyCheckoutId: v.string(),
    chargilyPaymentId: v.optional(v.string()),
    paidAt: v.number(),
    // Safety net: if the pending row was never recorded (e.g. the create
    // action failed after the gateway created the checkout), insert it here.
    ensureFor: v.optional(
      v.object({
        userId: v.id("users"),
        amountPaid: v.number(),
        currency: v.string(),
        accessUntil: v.number(),
      }),
    ),
  },
  handler: async (ctx, { chargilyCheckoutId, chargilyPaymentId, paidAt, ensureFor }) => {
    let payment = await ctx.db
      .query("payments")
      .withIndex("by_session", (q) => q.eq("chargilyCheckoutId", chargilyCheckoutId))
      .unique();
    if (!payment && ensureFor) {
      await ctx.db.insert("payments", {
        userId: ensureFor.userId,
        chargilyCheckoutId,
        amountPaid: ensureFor.amountPaid,
        currency: ensureFor.currency,
        paidAt,
        accessUntil: ensureFor.accessUntil,
        status: "pending",
      });
      payment = await ctx.db
        .query("payments")
        .withIndex("by_session", (q) => q.eq("chargilyCheckoutId", chargilyCheckoutId))
        .unique();
    }
    if (!payment) throw new Error(`No pending payment for checkout ${chargilyCheckoutId}`);
    if (payment.status === "paid") return payment._id; // idempotent

    await ctx.db.patch(payment._id, {
      status: "paid",
      paidAt,
      chargilyPaymentId,
    });

    // Extend the student's pass from the later of now / current expiry.
    const user = await ctx.db.get(payment.userId);
    if (user) {
      const base = Math.max(Date.now(), user.accessUntil ?? 0);
      await ctx.db.patch(user._id, { accessUntil: Math.max(base, payment.accessUntil) });
    }
    return payment._id;
  },
});

/** The caller's pending payments, oldest first (for success-return verification). */
export const listMyPendingPayments = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const rows = await ctx.db
      .query("payments")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("asc")
      .collect();
    return rows
      .filter((p) => p.status === "pending" && typeof p.chargilyCheckoutId === "string")
      .map((p) => ({
        chargilyCheckoutId: p.chargilyCheckoutId as string,
        amountPaid: p.amountPaid,
        currency: p.currency,
        accessUntil: p.accessUntil,
      }));
  },
});

/** The caller's payment history (for the billing page / support). */
export const listMyPayments = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    return await ctx.db
      .query("payments")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
  },
});
