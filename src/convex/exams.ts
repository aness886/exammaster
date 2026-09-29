import { getAuthUserId } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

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

/** All exams the signed-in user has uploaded, newest first. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    return await ctx.db
      .query("exams")
      .withIndex("by_owner", (q) => q.eq("ownerId", userId))
      .order("desc")
      .collect();
  },
});

/** One exam (must be owned by the caller). */
export const getMine = query({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const exam = await ctx.db.get(examId);
    if (!exam || exam.ownerId !== userId) return null;
    const questions = await ctx.db
      .query("questions")
      .withIndex("by_exam", (q) => q.eq("examId", examId))
      .order("asc")
      .collect();
    return { exam, questions };
  },
});

/** Create an exam with its questions in one transaction. */
export const create = mutation({
  args: examFields,
  handler: async (ctx, { title, subject, durationMinutes, questions }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    if (questions.length === 0) throw new Error("An exam needs at least one question");

    const examId = await ctx.db.insert("exams", {
      ownerId: userId,
      title: title.trim(),
      subject: subject?.trim() || undefined,
      durationMinutes,
      questionCount: questions.length,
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

/** Delete an exam, its questions, and its attempts. */
export const remove = mutation({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const exam = await ctx.db.get(examId);
    if (!exam || exam.ownerId !== userId) throw new Error("Exam not found");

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

/** All of the user's finished attempts, newest first. */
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
 * Start (or resume) an in-progress attempt of an exam. Resuming keeps the
 * original endsAt so a refresh doesn't hand back free time.
 */
export const startAttempt = mutation({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const exam = await ctx.db.get(examId);
    if (!exam || exam.ownerId !== userId) throw new Error("Exam not found");

    // A user may have many attempts per exam (retakes), so take the latest.
    const existing = await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (q) => q.eq("examId", examId).eq("userId", userId))
      .order("desc")
      .first();
    if (existing && existing.status === "in_progress" && existing.endsAt > Date.now()) {
      return existing._id;
    }

    const now = Date.now();
    const attemptId = await ctx.db.insert("attempts", {
      examId,
      userId,
      status: "in_progress",
      startedAt: now,
      endsAt: now + exam.durationMinutes * 60_000,
      answers: new Array(exam.questionCount).fill(null),
    });
    return attemptId;
  },
});

/** Fetch the caller's attempt, or null when it doesn't exist or isn't theirs. */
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

/** Save one answer during a live attempt. Ignored once submitted. */
export const saveAnswer = mutation({
  args: { attemptId: v.id("attempts"), index: v.number(), choice: v.union(v.number(), v.null()) },
  handler: async (ctx, { attemptId, index, choice }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) throw new Error("Attempt not found");
    if (attempt.status !== "in_progress") return;
    if (index < 0 || index >= attempt.answers.length) throw new Error("Bad question index");
    if (choice !== null && (choice < 0 || choice > 5)) throw new Error("Bad choice");

    const answers = [...attempt.answers];
    answers[index] = choice;
    await ctx.db.patch(attemptId, { answers });
  },
});

/** Submit an attempt, auto-grading against stored answer keys. */
export const submitAttempt = mutation({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) throw new Error("Attempt not found");
    if (attempt.status === "submitted") return;

    const questions = await ctx.db
      .query("questions")
      .withIndex("by_exam", (q) => q.eq("examId", attempt.examId))
      .order("asc")
      .collect();

    let correct = 0;
    for (let i = 0; i < questions.length; i++) {
      if (attempt.answers[i] === questions[i].correctIndex) correct++;
    }
    const score = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
    await ctx.db.patch(attemptId, { status: "submitted", submittedAt: Date.now(), score });
  },
});

/** Full result sheet: attempt, exam, questions (with keys) for review. */
export const getResult = query({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) return null;
    const exam = await ctx.db.get(attempt.examId);
    if (!exam) return null;
    const questions = await ctx.db
      .query("questions")
      .withIndex("by_exam", (q) => q.eq("examId", attempt.examId))
      .order("asc")
      .collect();
    return { attempt, exam, questions };
  },
});
