import { getAuthUserId } from "@convex-dev/auth/server";
import type { Auth } from "convex/server";
import { query, mutation, internalMutation } from "./_generated/server";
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
    return isAdmin ? all : all.filter((e) => e.published !== false);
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
    if (!isAdmin && exam.published === false) return null;
    // Answer keys are withheld from students until their attempt is graded;
    // students need an active pass to even load the exam.
    if (!isAdmin && !hasActiveAccess(me.user)) return { locked: true as const };
    const questions = await ctx.db
      .query("questions")
      .withIndex("by_exam", (q) => q.eq("examId", examId))
      .order("asc")
      .collect();
    return { exam, questions, isAdmin };
  },
});

/** Create an exam (admin only). */
export const createExam = mutation({
  args: examFields,
  handler: async (ctx, { title, subject, durationMinutes, questions }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") {
      throw new Error("Only the admin can upload exams.");
    }
    if (questions.length === 0) throw new Error("An exam needs at least one question");

    const examId = await ctx.db.insert("exams", {
      title: title.trim(),
      subject: subject?.trim() || undefined,
      durationMinutes,
      questionCount: questions.length,
      published: true,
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
 */
export const startAttempt = mutation({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const me = await currentUserDoc(ctx);
    if (!me) throw new Error("Not signed in");
    if (!hasActiveAccess(me.user)) {
      throw new Error("Your semester pass has expired or hasn't been purchased yet.");
    }
    const exam = await ctx.db.get(examId);
    if (!exam || exam.published === false) throw new Error("Exam not found");

    // A student may retake; take the latest attempt for this exam+user.
    const existing = await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (q) => q.eq("examId", examId).eq("userId", me.userId))
      .order("desc")
      .first();
    if (existing && existing.status === "in_progress" && existing.endsAt > Date.now()) {
      return existing._id;
    }

    const now = Date.now();
    return await ctx.db.insert("attempts", {
      examId,
      userId: me.userId,
      status: "in_progress",
      startedAt: now,
      endsAt: now + exam.durationMinutes * 60_000,
      answers: new Array(exam.questionCount).fill(null),
    });
  },
});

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
  },
  handler: async (ctx, { chargilyCheckoutId, amountPaid, currency, accessUntil }) => {
    const me = await currentUserDoc(ctx);
    if (!me) throw new Error("Not signed in");
    return await ctx.db.insert("payments", {
      userId: me.userId,
      chargilyCheckoutId,
      amountPaid,
      currency,
      paidAt: Date.now(),
      accessUntil,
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
