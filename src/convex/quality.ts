import { getAuthUserId } from "@convex-dev/auth/server";
import type { Auth } from "convex/server";
import { query, mutation, internalMutation, internalQuery, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { buildCohortBreakdown, findMislabelled } from "./cohortAnalytics";
import {
  activePasses,
  activeYearIds,
  bestAccessUntil,
  canAccessYear,
  hasAllYearsAccess,
  hasAnyPass,
  hasPassForYear,
  withYearPass,
} from "./access";
import {
  isReviewPreset,
  reviewIntervalDays,
  type ReviewPresetId,
} from "./studyAnalytics";
import {
  correctSet,
  gradeQuestion,
  questionGradingMode,
  type GradingMode,
} from "../lib/grading";

// Question-level validators -------------------------------------------------

/** The correction system an exam or a single question is graded with. */
const gradingModeValidator = v.union(
  v.literal("strict"),
  v.literal("partial"),
  v.literal("negative"),
  v.literal("all_or_nothing"),
  v.literal("general"),
);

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

/**
 * Does this user hold any live pass (or is admin)? Passes are per year; this is
 * the coarse "is this student a paying student at all" check. Use
 * canAccessYear / hasPassForYear when the year matters.
 */
export function hasActiveAccess(user: any, now = Date.now()): boolean {
  return hasAnyPass(user, now);
}

// ---------------------------------------------------------------- exams

/**
 * Exams visible to the caller: admins see all; students see published papers
 * from the years they hold a pass for.
 */
export const listExams = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me) return [];
    const isAdmin = me.user.appRole === "admin";
    const all = await ctx.db.query("exams").order("desc").collect();
    const live = all.filter((e) => e.deletedAt === undefined);
    if (isAdmin) return live;
    return live.filter(
      (e) => e.published !== false && canAccessYear(me.user, e.yearId as Id<"years"> | undefined),
    );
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
    if (!isAdmin && !canAccessYear(me.user, exam.yearId as Id<"years"> | undefined)) {
      return { locked: true as const };
    }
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

/**
 * The student-facing view of an exam: the paper, minus the answer keys.
 *
 * `getExam` above still serves full documents because the admin question editor
 * needs them. Nothing on the student side may use it: correctIndex /
 * correctIndexes / explanation are stripped here, and are only ever released by
 * getPracticeKeys (practice mode, answered question) and getResult (submitted).
 */
export const getStudentExam = query({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const me = await currentUserDoc(ctx);
    if (!me) return null;
    const exam = await ctx.db.get(examId);
    if (!exam || exam.published === false || exam.deletedAt !== undefined) return null;
    if (!canAccessYear(me.user, exam.yearId as Id<"years"> | undefined)) {
      return { locked: true as const };
    }

    const all = await ctx.db
      .query("questions")
      .withIndex("by_exam", (q) => q.eq("examId", examId))
      .order("asc")
      .collect();
    // Answer keys stripped: the student browser never holds them.
    const questions = all
      .filter((q) => q.deletedAt === undefined)
      .map(({ correctIndex, correctIndexes, explanation, ...rest }) => rest);

    // An unfinished run can be picked back up from the exam page.
    const previous = await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (q) => q.eq("examId", examId).eq("userId", me.userId))
      .order("desc")
      .collect();
    const live = previous.find(
      (a) => a.status === "in_progress" && (a.perQuestion?.length ?? 0) === 0,
    );
    return {
      exam,
      questions,
      resume: live
        ? {
            attemptId: live._id,
            startedAt: live.startedAt,
            viewMode: live.viewMode ?? "slide",
            timeMode: live.timeMode ?? "stopwatch",
            limitMinutes: live.limitMinutes ?? null,
          }
        : null,
    };
  },
});

/**
 * Answer keys for the questions a student has answered and confirmed with the
 * confirm button in an in-progress run with instant correction — the only
 * moment a key is allowed to reach the client before the paper is graded.
 * Runs without instant correction get nothing here.
 */
export const getPracticeKeys = query({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return {};
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) return {};
    if (
      attempt.status !== "in_progress" ||
      (attempt.mode !== "practice" && attempt.instantFeedback !== true)
    )
      return {};

    const ids = attempt.questionIds ?? [];
    const sets = attempt.answerSets ?? [];
    // The paper's correction system, so practice feedback previews the real
    // mark the question will earn on submit.
    const exam = attempt.examId ? await ctx.db.get(attempt.examId) : null;
    const paperMode = exam?.settings?.gradingMode ?? "partial";
    const out: Record<
      number,
      { key: number[]; explanation?: string; gradingMode: GradingMode }
    > = {};
    for (let i = 0; i < ids.length; i++) {
      if ((sets[i] ?? []).length === 0 || attempt.confirmed?.[i] !== true) continue;
      const q = await ctx.db.get(ids[i]);
      if (!q) continue;
      out[i] = {
        key: Array.from(correctSet(q)),
        explanation: q.explanation,
        gradingMode: questionGradingMode(q, paperMode),
      };
    }
    return out;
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
        gradingMode: v.optional(gradingModeValidator),
        penalty: v.optional(v.number()),
        passMark: v.optional(v.number()),
      }),
    ),
  },
  handler: async (ctx, { title, subject, durationMinutes, questions, moduleId, kind, settings }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") {
      throw new Error("Only the admin can upload exams.");
    }
    // An empty paper is allowed: the module page creates it and the admin
    // fills it in straight after, from the question editor.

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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") {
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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") {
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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can delete questions.");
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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can restore questions.");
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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can delete questions.");
    await ctx.db.delete(questionId);
  },
});

/** Trashed questions across every exam (admin only, last 30 days). */
export const listTrashedQuestions = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") return []; // viewers read too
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
    if (!me || me.user.appRole !== "admin") return []; // viewers read too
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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") {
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

/**
 * Who should hear about this paper, and what it is called.
 *
 * Lives here (not in the node action) because an action has no `ctx.db`: the
 * audience is read in a normal Convex function and the mail is sent from the
 * action. Only students with a verified email and an unexpired pass are
 * included — they are exactly the people who can open the paper on arrival.
 */
export const announceAudience = internalQuery({
  args: { callerId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { callerId, examId }) => {
    const me = await ctx.db.get(callerId);
    if (!me || me.appRole !== "admin" || me.adminTier === "viewer") {
      throw new Error("Only the admin can notify students.");
    }
    const exam = await ctx.db.get(examId);
    if (!exam) throw new Error("Paper not found.");

    const now = Date.now();
    const users = await ctx.db.query("users").collect();
    const recipients = users
      .filter(
        (u) =>
          u.appRole !== "admin" &&
          !u.isAnonymous &&
          typeof u.email === "string" &&
          u.email.length > 3 &&
          typeof u.accessUntil === "number" &&
          u.accessUntil > now,
      )
      .map((u) => u.email as string);

    return { title: exam.title, recipients };
  },
});

/** Publish / unpublish an exam (admin only). */
export const setExamPublished = mutation({
  args: { examId: v.id("exams"), published: v.boolean() },
  handler: async (ctx, { examId, published }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") {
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
    // Start-screen choices: how the paper is laid out, and whether the student
    // wants a countdown or a count-up stopwatch (the admin sets neither).
    viewMode: v.optional(v.union(v.literal("slide"), v.literal("list"))),
    timeMode: v.optional(v.union(v.literal("countdown"), v.literal("stopwatch"))),
    limitMinutes: v.optional(v.number()),
    // Start-screen choice: correct each answer right away even in exam mode.
    instantFeedback: v.optional(v.boolean()),
    // Explicit "continue where I left off" from the exam page.
    resumeAttemptId: v.optional(v.id("attempts")),
  },
  handler: async (ctx, {
    examId,
    questionIds,
    mode,
    viewMode,
    timeMode,
    limitMinutes,
    instantFeedback,
    resumeAttemptId,
  }) => {
    const me = await currentUserDoc(ctx);
    if (!me) throw new Error("Not signed in");
    const exam = await ctx.db.get(examId);
    if (!exam || exam.published === false || exam.deletedAt !== undefined) {
      throw new Error("Exam not found");
    }
    if (!canAccessYear(me.user, exam.yearId as Id<"years"> | undefined)) {
      throw new Error("This paper belongs to a year you don't have a pass for.");
    }
    const settings = exam.settings ?? {};
    const runMode = mode ?? "exam";

    // "Continue" from the exam page: hand back the very same run, whatever its
    // age, as long as it is still playable.
    if (resumeAttemptId) {
      const prev = await ctx.db.get(resumeAttemptId);
      const resumable =
        prev &&
        prev.examId === examId &&
        prev.userId === me.userId &&
        prev.status === "in_progress" &&
        prev.submittedAt === undefined &&
        (prev.perQuestion?.length ?? 0) === 0 &&
        (prev.questionIds?.length ?? 0) > 0;
      if (resumable) {
        for (const id of prev.questionIds ?? []) {
          if (!(await ctx.db.get(id))) throw new Error("This run is no longer available.");
        }
        return prev._id;
      }
    }

    // Start-screen choices, resolved once and snapshotted on the attempt.
    const chosenView = viewMode ?? settings.viewMode ?? "slide";
    const untimedBySetup = runMode === "practice" || settings.timerEnabled === false;
    // The student picks the clock on the start screen, and the two are kept
    // strictly apart: a "stopwatch" only counts the elapsed time up, while a
    // "countdown" runs down to zero and auto-submits.
    const chosenTime: "countdown" | "stopwatch" =
      untimedBySetup ? "stopwatch" : (timeMode ?? "countdown");
    const chosenLimit =
      chosenTime === "countdown"
        ? Math.max(1, Math.min(600, Math.round(limitMinutes ?? 30)))
        : undefined;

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
    // Switching the corrections choice starts fresh too — a resumed run keeps
    // the instant-reveal setting it was started with.
    const wantInstant = instantFeedback === true;
    const RESUME_WINDOW_MS = 2 * 60_000;
    // A run is only resumed when the student picked the same layout and clock;
    // changing either on the start screen starts a fresh attempt.
    const sameSetup =
      (existing?.viewMode ?? "slide") === chosenView &&
      (existing?.timeMode ?? "countdown") === chosenTime &&
      (existing?.instantFeedback === true) === wantInstant;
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
      // A very recent run is treated as a reload, not a new attempt, so a
      // refresh or a dropped connection doesn't wipe the paper. Anything older
      // is a deliberate restart and gets a freshly reshuffled run.
      Date.now() - existing.startedAt < RESUME_WINDOW_MS &&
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
      } else if (runMode === "exam" || settings.shuffleQuestions) {
        // Every exam run gets a fresh question order.
        qs = shuffle(qs);
      }
    }

    const now = Date.now();
    // A countdown ends at zero; a stopwatch runs on a 24h safety window and is
    // only ever stopped by the student.
    const endsAt =
      chosenTime === "countdown" && chosenLimit
        ? now + chosenLimit * 60_000
        : now + 24 * 60 * 60 * 1000;

    // This run replaces any earlier unfinished one: mark those abandoned so a
    // restart never leaves a stale resumable attempt behind.
    for (const a of await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (q) => q.eq("examId", examId).eq("userId", me.userId))
      .collect()) {
      if (a.status === "in_progress" && (a.perQuestion?.length ?? 0) === 0) {
        await ctx.db.patch(a._id, { status: "abandoned" });
      }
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
      instantFeedback: wantInstant,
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

/**
 * Remember which question the student is looking at, so a page refresh
 * reopens the run on the same question instead of the first one.
 */
export const saveCursor = mutation({
  args: { attemptId: v.id("attempts"), index: v.number() },
  handler: async (ctx, { attemptId, index }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) throw new Error("Attempt not found");
    if (attempt.status !== "in_progress") return;
    if (index < 0 || index >= attempt.answers.length) throw new Error("Bad question index");
    if (attempt.cursor === index) return;
    await ctx.db.patch(attemptId, { cursor: index });
  },
});

/**
 * Confirm one question: what the student wrote there stays locked and
 * getPracticeKeys may now release that question's key.
 */
export const confirmQuestion = mutation({
  args: { attemptId: v.id("attempts"), index: v.number() },
  handler: async (ctx, { attemptId, index }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) throw new Error("Attempt not found");
    if (attempt.status !== "in_progress") return;
    if (index < 0 || index >= attempt.answers.length) throw new Error("Bad question index");

    const len = attempt.answers.length;
    const next: boolean[] = Array.from(
      { length: len },
      (_, i) => attempt.confirmed?.[i] === true,
    );
    next[index] = true;
    await ctx.db.patch(attemptId, { confirmed: next });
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
    // The mock's answer key never leaves the server.
    const { mockKeys, ...safe } = attempt;
    void mockKeys;
    return safe;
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
    if (index < 0 || index >= attempt.answers.length) throw new Error("Bad question index");
    // A confirmed answer is locked; later writes to it are refused.
    if (attempt.confirmed?.[index] === true) return;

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
const DAY = 24 * 60 * 60 * 1000;
/**
 * Which review preset the student chose. Read per grading run so a change in
 * settings takes effect from the next paper without a migration.
 */
async function reviewPresetFor(ctx: any, userId: Id<"users">): Promise<ReviewPresetId> {
  const user = await ctx.db.get(userId);
  const preset = (user as { reviewPreset?: unknown } | null)?.reviewPreset;
  return isReviewPreset(preset) ? preset : "standard";
}

/**
 * Upsert one question's spaced-repetition state. Called on every graded paper,
 * so the notebook and the review schedule stay in step with real performance.
 */
async function scheduleReview(
  ctx: { db: { query: (t: any) => any; patch: (id: any, doc: any) => Promise<any>; insert: (t: any, doc: any) => Promise<any> } },
  userId: Id<"users">,
  questionId: Id<"questions">,
  examId: Id<"exams">,
  wasCorrect: boolean,
  now: number,
  preset: ReviewPresetId = "standard",
) {
  const existing = await ctx.db
    .query("reviewStates")
    .withIndex("by_user_question", (q: any) =>
      q.eq("userId", userId).eq("questionId", questionId),
    )
    .first();
  const streak = wasCorrect ? (existing?.streak ?? 0) + 1 : 0;
  const intervalDays = reviewIntervalDays(streak, wasCorrect, preset);
  const doc = {
    userId,
    questionId,
    examId,
    misses: (existing?.misses ?? 0) + (wasCorrect ? 0 : 1),
    streak,
    intervalDays,
    nextReviewAt: now + intervalDays * DAY,
    lastGradedAt: now,
  };
  if (existing) await ctx.db.patch(existing._id, doc);
  else await ctx.db.insert("reviewStates", doc);
}

// Correction systems live in ../lib/grading.ts (shared with the client and
// tests): gradeQuestion(q, selected, mode, penalty) + questionGradingMode().

export const submitAttempt = mutation({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) throw new Error("Attempt not found");
    if (attempt.status === "submitted") return;

    const exam = attempt.examId ? await ctx.db.get(attempt.examId) : null;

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
    if (questions.length === 0 && attempt.examId) {
      const examId = attempt.examId;
      const fallback = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", examId))
        .order("asc")
        .collect();
      questions.push(...fallback);
    }

    const sets = attempt.answerSets ?? attempt.answers.map((a) => (a == null ? [] : [a]));

    let earnedPoints = 0;
    const perQuestion: {
      earned: number;
      points: number;
      status: "correct" | "partial" | "wrong" | "unanswered";
    }[] = [];
    const wrongQuestionIds: Id<"questions">[] = [];
    let correctCount = 0;

    // The 20 points are split equally across the questions: a paper of 10
    // questions is worth 2 points each, 20 questions 1 point each. Inside a
    // question, the correction system (exam setting, or the question's own
    // override) decides how of that share the student keeps.
    const count = questions.length;
    const share = count > 0 ? 20 / count : 0;
    const totalPoints = 20;
    const paperMode = exam?.settings?.gradingMode ?? "partial";
    const penalty = exam?.settings?.penalty ?? 1;

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const { earned, status } = gradeQuestion(
        q,
        sets[i] ?? [],
        questionGradingMode(q, paperMode),
        penalty,
      );
      const points = Math.round(earned * share * 100) / 100;
      earnedPoints += earned * share;
      perQuestion.push({ earned, points, status });
      if (status === "correct") correctCount++;
      if (status === "wrong" || status === "partial") wrongQuestionIds.push(q._id);
    }

    const mark20 = count > 0 ? earnedPoints : 0;
    const pct = count > 0 ? Math.round((earnedPoints / 20) * 100) : 0;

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

    // Spaced repetition: a miss resets the interval, a clean answer grows it.
    // The student's chosen preset decides the ladder.
    const now = Date.now();
    const preset = await reviewPresetFor(ctx, userId);
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const status = perQuestion[i].status;
      if (status === "unanswered") continue;
      await scheduleReview(ctx, userId, q._id, q.examId, status === "correct", now, preset);
    }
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
    // Only a graded run has a result: this query is where the answer keys are
    // released, so an unfinished paper must never render.
    if (attempt.status !== "submitted" || attempt.submittedAt === undefined) return null;
    // A concours blanc has no exam row; the attempt carries its own title.
    const exam = attempt.examId ? await ctx.db.get(attempt.examId) : null;
    if (attempt.examId && !exam) return null;

    const qIds = attempt.questionIds ?? [];
    // Keep snapshot positions: deleted questions stay as null placeholders so
    // indexes stay aligned with answers / perQuestion. The UI skips nulls.
    const questions: (Doc<"questions"> | null)[] = await Promise.all(
      qIds.map((id) => ctx.db.get(id)),
    );
    if (questions.every((q) => q === null) && attempt.examId) {
      const examId = attempt.examId;
      const fallback = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", examId))
        .order("asc")
        .collect();
      return { attempt, exam, questions: fallback };
    }
    return { attempt, exam, questions };
  },
});

// ---------------------------------------------------------------- years & modules

/**
 * All years in order, plus their modules — the home screen content tree.
 * Locked years stay in the list (the student can buy them) but their modules
 * are withheld so nothing about the content leaks before purchase.
 */
export const listYears = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me) return null;
    const isAdmin = me.user.appRole === "admin";
    const years = await ctx.db.query("years").withIndex("by_order").order("asc").collect();
    const modules = await ctx.db.query("modules").collect();
    return years.map((y) => {
      const unlocked = hasPassForYear(me.user, y._id);
      const own = modules.filter((m) => m.yearId === y._id).sort((a, b) => a.order - b.order);
      return {
        ...y,
        locked: !unlocked,
        moduleCount: own.length,
        modules: unlocked || isAdmin ? own : [],
      };
    });
  },
});

export const createYear = mutation({
  args: { title: v.string() },
  handler: async (ctx, { title }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can add years.");
    const all = await ctx.db.query("years").collect();
    return await ctx.db.insert("years", { title: title.trim(), order: all.length });
  },
});

export const renameYear = mutation({
  args: { yearId: v.id("years"), title: v.string() },
  handler: async (ctx, { yearId, title }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can rename years.");
    await ctx.db.patch(yearId, { title: title.trim() });
  },
});

/** Delete a year, its modules and every exam under it (admin only). */
export const removeYear = mutation({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can delete years.");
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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can add modules.");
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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can rename modules.");
    await ctx.db.patch(moduleId, { title: title.trim() });
  },
});

export const renameExam = mutation({
  args: { examId: v.id("exams"), title: v.string() },
  handler: async (ctx, { examId, title }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can rename exams.");
    await ctx.db.patch(examId, { title: title.trim() });
  },
});

/** Delete a module and every lecture/exam under it (admin only). */
export const removeModule = mutation({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can delete modules.");
    await removeExamCascade(ctx, moduleId);
    await removeTermsCascade(ctx, moduleId);
    await ctx.db.delete(moduleId);
  },
});

// ---------------------------------------------------------------- terms

const TERM_KINDS = ["year", "semester", "trimester", "custom"] as const;

/**
 * Add a semester / trimestre to a module. Modules in Algeria are taught either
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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can add terms.");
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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can edit terms.");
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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can delete terms.");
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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can file papers.");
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
        // Correction system for this question only; absent = the paper's mode.
        gradingMode: v.optional(gradingModeValidator),
      }),
    ),
  },
  handler: async (ctx, { examId, questions }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can edit questions.");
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
        gradingMode: q.gradingMode,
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
      gradingMode: v.optional(gradingModeValidator),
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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can change settings.");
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
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Only the admin can create exams.");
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

/** A year with its modules (breadcrumb + year page). Locked years report it. */
export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await currentUserDoc(ctx);
    if (!me) return null;
    const year = await ctx.db.get(yearId);
    if (!year) return null;
    const isAdmin = me.user.appRole === "admin";
    const unlocked = hasPassForYear(me.user, yearId);
    const all = await ctx.db
      .query("modules")
      .withIndex("by_year_id", (q) => q.eq("yearId", yearId))
      .collect();
    const modules = all.sort((a, b) => a.order - b.order);
    return {
      year,
      locked: !unlocked,
      moduleCount: modules.length,
      modules: unlocked || isAdmin ? modules : [],
    };
  },
});

// ---------------------------------------------------------------- billing

/**
 * The caller's access state, for gating the UI.
 * `passes` lists the years they actually bought, so the pricing page can mark
 * them as owned instead of selling the same year twice.
 */
export const getAccessState = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me) return { signedIn: false as const };
    const now = Date.now();
    const isAdmin = me.user.appRole === "admin";
    const active = activePasses(me.user, now);
    const yearTitles = new Map<string, string>();
    for (const p of active) {
      const year = await ctx.db.get(p.yearId);
      if (year) yearTitles.set(p.yearId as string, year.title);
    }
    return {
      signedIn: true as const,
      appRole: me.user.appRole ?? "student",
      isAdmin,
      // True when at least one year is open (admins always).
      hasAccess: isAdmin || active.length > 0 || bestAccessUntil(me.user, now) !== null,
      // Farthest live expiry across every pass — the "valid through" label.
      accessUntil: bestAccessUntil(me.user, now),
      // Per-year passes, soonest first.
      passes: isAdmin
        ? []
        : active
            .map((p) => ({
              yearId: p.yearId,
              yearTitle: yearTitles.get(p.yearId as string) ?? "",
              accessUntil: p.accessUntil,
            }))
            .sort((a, b) => a.accessUntil - b.accessUntil),
      // Ids of open years (empty for admins / all-years holders).
      activeYearIds: isAdmin ? [] : activeYearIds(me.user, now),
      // True when every year is open (admin, or an all-years grant), which is
      // how the UI knows not to render per-year buy buttons.
      allYears: isAdmin || hasAllYearsAccess(me.user, now),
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
    // Which year this checkout unlocks.
    yearId: v.optional(v.id("years")),
  },
  handler: async (ctx, { chargilyCheckoutId, amountPaid, currency, accessUntil, seats, yearId }) => {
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
      yearId,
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
        yearId: v.optional(v.id("years")),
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
        yearId: ensureFor.yearId,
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

    // Grant exactly what was paid for: the year this checkout was created for.
    // Renewing the same year stacks onto the time already left on it.
    const user = await ctx.db.get(payment.userId);
    if (user && payment.yearId) {
      await ctx.db.patch(user._id, {
        passes: withYearPass(user.passes, payment.yearId, payment.accessUntil, paidAt),
      });
    } else if (user) {
      // Row without a year (pre-year-pass data): keep the old all-years grant.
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
        yearId: p.yearId,
      }));
  },
});

/** The caller's payment history (for the billing page / support). */
export const listMyPayments = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const rows = await ctx.db
      .query("payments")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
    // Resolve the year title so receipts read "Year 3 — pass", not an id.
    return await Promise.all(
      rows.map(async (p) => {
        const year = p.yearId ? await ctx.db.get(p.yearId) : null;
        return { ...p, yearTitle: year?.title ?? null };
      }),
    );
  },
});

// Cohort analytics query for admin dashboard
export const getCohortAnalytics = query({
  args: {},
  handler: async (ctx) => {
    const me = await getAuthUserId(ctx);
    if (!me) throw new Error("Not signed in");
    const user = await ctx.db.get(me);
    if (!user || user.appRole !== "admin") throw new Error("Only admins can view cohort analytics.");

    // Build breakdowns for modules and exams
    const modules = await ctx.db.query("modules").collect();
    const exams = await ctx.db.query("exams").collect();
    const attempts = await ctx.db.query("attempts").collect();

    // Per-question results for module breakdown
    const moduleQuestionResults: { key: string; title: string; yearTitle: string; results: { attempts: number; correct: number; difficulty: "easy" | "medium" | "hard" }[] }[] = [];

    for (const module of modules) {
      let yearTitle = "";
      if (module.yearId) {
        const year = await ctx.db.get(module.yearId);
        yearTitle = year?.title ?? "";
      }
      const questions = await ctx.db
        .query("questions")
        .collect();

      const results = [];
      for (const question of questions) {
        const questionAttempts = attempts.filter(a => a.questionIds?.includes(question._id));
        let correct = 0;
        for (const attempt of questionAttempts) {
          const set = attempt.answerSets?.[question.order] ?? [];
          if (set.length > 0 && set[0] === question.correctIndex) {
            correct++;
          }
        }
        results.push({
          attempts: questionAttempts.length,
          correct,
          difficulty: question.difficulty ?? "medium"
        });
      }

      moduleQuestionResults.push({
        key: module._id,
        title: module.title,
        yearTitle,
        results
      });
    }

    // Per-question results for exam breakdown (ungrouped papers)
    const examQuestionResults: { key: string; title: string; yearTitle: string; results: { attempts: number; correct: number; difficulty: "easy" | "medium" | "hard" }[] }[] = [];

    for (const exam of exams) {
      if (exam.kind === "lecture") continue; // Skip lectures as per original function
      let yearTitle = "";
      if (exam.yearId) {
        const year = await ctx.db.get(exam.yearId);
        yearTitle = year?.title ?? "";
      }
      const questions = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", exam._id))
        .collect();

      const results = [];
      for (const question of questions) {
        const questionAttempts = attempts.filter(a => a.questionIds?.includes(question._id));
        let correct = 0;
        for (const attempt of questionAttempts) {
          const set = attempt.answerSets?.[question.order] ?? [];
          if (set.length > 0 && set[0] === question.correctIndex) {
            correct++;
          }
        }
        results.push({
          attempts: questionAttempts.length,
          correct,
          difficulty: question.difficulty ?? "medium"
        });
      }

      examQuestionResults.push({
        key: exam._id,
        title: exam.title,
        yearTitle,
        results
      });
    }

    // Build breakdowns
    const moduleBreakdown = buildCohortBreakdown(moduleQuestionResults);
    const examBreakdown = buildCohortBreakdown(examQuestionResults);

    // Flatten all questions for mislabelled detection
    const allQuestions: {
      questionId: string;
      examTitle: string;
      prompt: string;
      difficulty: "easy" | "medium" | "hard";
      attempts: number;
      correct: number;
    }[] = [];

    for (const exam of exams) {
      const questions = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", exam._id))
        .collect();

      for (const question of questions) {
        const questionAttempts = attempts.filter(a => a.questionIds?.includes(question._id));
        let correct = 0;
        for (const attempt of questionAttempts) {
          const set = attempt.answerSets?.[question.order] ?? [];
          if (set.length > 0 && set[0] === question.correctIndex) {
            correct++;
          }
        }
        allQuestions.push({
          questionId: question._id,
          examTitle: exam.title,
          prompt: question.prompt,
          difficulty: question.difficulty ?? "medium",
          attempts: questionAttempts.length,
          correct
        });
      }
    }

    const mislabelled = findMislabelled(allQuestions);

    return {
      moduleBreakdown,
      examBreakdown,
      mislabelled
    };
  }
});

// ---------------------------------------------------------------- question health (admin panel)

/**
 * Per-question health across the whole bank, for AdminQualityPanels.tsx: how
 * often students land the right answer, flagged tooHard / tooEasy / ok / unseen.
 */
export type HealthFlag = "tooHard" | "tooEasy" | "ok" | "unseen";

/** Partial credit counts half towards "the student had it". */
function flagFor(attempts: number, successRate: number): HealthFlag {
  if (attempts === 0) return "unseen";
  if (successRate < 0.4) return "tooHard";
  if (successRate > 0.85) return "tooEasy";
  return "ok";
}

type HealthRow = {
  questionId: string;
  examTitle: string;
  prompt: string;
  attempts: number;
  /** 0..1 share of attempts that were fully (or half-) correct. */
  successRate: number;
  flag: HealthFlag;
};

/**
 * One pass over the bank and every graded attempt, shared by
 * getQuestionHealth and getHealthSummary so the tiles and the list can never
 * disagree about a number.
 */
async function questionHealthRows(ctx: QueryCtx): Promise<HealthRow[]> {
  const me = await currentUserDoc(ctx);
  if (!me || me.user.appRole !== "admin") return [];

  const questions = (await ctx.db.query("questions").collect()).filter(
    (q) => q.deletedAt === undefined,
  );
  const examIds = [...new Set(questions.map((q) => q.examId))];
  const exams = await Promise.all(examIds.map((id) => ctx.db.get(id)));
  const examTitle = new Map<string, string>(
    examIds.map((id, i) => [id as string, exams[i]?.title ?? ""]),
  );

  // Graded runs carry the exact question sequence plus the per-question result,
  // so a shuffled paper still credits each question it was answered on.
  const stats = new Map<string, { runs: number; earned: number }>();
  for (const attempt of await ctx.db.query("attempts").collect()) {
    if (attempt.status !== "submitted") continue;
    const ids = attempt.questionIds;
    const results = attempt.perQuestion;
    if (!ids || !results || ids.length !== results.length) continue;
    for (let i = 0; i < ids.length; i++) {
      const status = results[i].status;
      // Skipped questions say nothing about the question's difficulty.
      if (status === "unanswered") continue;
      const key = ids[i] as string;
      const cur = stats.get(key) ?? { runs: 0, earned: 0 };
      cur.runs += 1;
      cur.earned += status === "correct" ? 1 : status === "partial" ? 0.5 : 0;
      stats.set(key, cur);
    }
  }

  const rows: HealthRow[] = questions.map((q) => {
    const stat = stats.get(q._id as string);
    const runs = stat?.runs ?? 0;
    const successRate = runs > 0 ? stat!.earned / runs : 0;
    return {
      questionId: q._id,
      examTitle: examTitle.get(q.examId as string) ?? "",
      prompt: q.prompt,
      attempts: runs,
      successRate,
      flag: flagFor(runs, successRate),
    };
  });

  // Worst first; questions nobody has sat yet trail at the end.
  return rows.sort((a, b) => {
    if (a.attempts === 0 || b.attempts === 0) {
      return a.attempts === b.attempts ? 0 : a.attempts === 0 ? 1 : -1;
    }
    return a.successRate - b.successRate;
  });
}

/** Per-question success rates + flags for the admin quality panel. */
export const getQuestionHealth = query({
  args: {},
  handler: async (ctx) => await questionHealthRows(ctx),
});

/** How many questions sit in each health bucket (the panel's four tiles). */
export const getHealthSummary = query({
  args: {},
  handler: async (ctx) => {
    const counts = { tooHard: 0, tooEasy: 0, ok: 0, unseen: 0 };
    for (const row of await questionHealthRows(ctx)) counts[row.flag] += 1;
    return counts;
  },
});

/**
 * Open student reports, newest first, joined with the exam, the reporter and
 * the question key so the admin can judge a dispute without leaving the panel.
 */
export const listOpenReports = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") return [];
    const open = await ctx.db
      .query("questionReports")
      .withIndex("by_status", (q) => q.eq("status", "open"))
      .collect();
    const rows = await Promise.all(
      open.map(async (r) => {
        const [q, exam, user] = await Promise.all([
          ctx.db.get(r.questionId),
          ctx.db.get(r.examId),
          ctx.db.get(r.userId),
        ]);
        return {
          _id: r._id,
          examTitle: exam?.title ?? "",
          student: user?.name || user?.email || "",
          prompt: q?.prompt ?? "",
          key: q
            ? q.multi && q.correctIndexes && q.correctIndexes.length > 0
              ? q.correctIndexes
              : [q.correctIndex]
            : [],
          chosen: r.chosen ?? [],
          reason: r.reason,
          createdAt: r.createdAt,
        };
      }),
    );
    return rows.sort((a, b) => b.createdAt - a.createdAt);
  },
});

/** Close a student report once it has been reviewed (admin only). */
export const resolveReport = mutation({
  args: { reportId: v.id("questionReports") },
  handler: async (ctx, { reportId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") throw new Error("Only the admin can resolve reports.");
    await ctx.db.patch(reportId, { status: "resolved", resolvedAt: Date.now() });
  },
});