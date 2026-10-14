import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  GRADING_MODES,
  gradeQuestion,
  isGradingMode,
  questionGradingMode,
} from "../lib/grading";

/**
 * The correction systems, re-exported from one canonical place so the UI,
 * the grader in quality.ts and tests/convex/grading.test.ts share a single
 * implementation.
 */
export { GRADING_MODES, gradeQuestion, isGradingMode, questionGradingMode };
export type { GradingMode } from "../lib/grading";

export const getQuestionStats = query({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const qs =
      await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", examId))
        .collect();
    if (!qs.length) return [];
    const stats = new Map<
      string,
      { attempted: number; correct: number }
    >();
    const attempts = await ctx.db.query("attempts").collect();
    for (const a of attempts) {
      const ids = a.questionIds ?? [];
      const per = a.perQuestion ?? [];
      for (let i = 0; i < ids.length; i++) {
        const qid = ids[i];
        if (qid === null) continue;
        const row = stats.get(qid);
        const s = row ?? { attempted: 0, correct: 0 };
        s.attempted += 1;
        if (per[i]?.status === "correct") s.correct += 1;
        stats.set(qid, s);
      }
    }
    return Array.from(stats.entries()).map(([id, s]) => ({
      _id: id as Id<"questions">,
      attempted: s.attempted,
      correct: s.correct,
      accuracy: s.attempted > 0
        ? Math.round((s.correct / s.attempted) * 100)
        : 0,
    }));
  },
});

export const listReports = query({
  args: {},
  handler: async (ctx) => {
    return [];
  },
});

export const getAttempt = query({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const a = await ctx.db.get("attempts", attemptId);
    if (!a) return null;
    const exam = a.examId
      ? await ctx.db.get("exams", a.examId)
      : undefined;
    const questions =
      exam && exam.questionCount != null
        ? await ctx.db
            .query("questions")
            .withIndex("by_exam", (q) =>
              q.eq("examId", exam!._id),
            )
            .collect()
        : [];
    return {
      _id: a._id,
      examId: a.examId,
      userId: a.userId,
      status: a.status,
      startedAt: a.startedAt,
      endsAt: a.endsAt,
      submittedAt: a.submittedAt,
      answers: a.answers,
      score: a.score,
      questionIds: a.questionIds,
      answerSets: a.answerSets,
      perQuestion: a.perQuestion,
      totalPoints: a.totalPoints,
      earnedPoints: a.earnedPoints,
      mark20: a.mark20,
      wrongQuestionIds: a.wrongQuestionIds,
      confidence: a.confidence,
      mode: a.mode,
      viewMode: a.viewMode,
      limitMinutes: a.limitMinutes,
      timeMode: a.timeMode,
      pausedAt: a.pausedAt,
      pausedMs: a.pausedMs,
      sectionPlan: a.sectionPlan,
      sectionIndex: a.sectionIndex,
      mockTitle: a.mockTitle,
      examTitle: exam?.title ?? "exam",
      examDurationMinutes: exam?.durationMinutes,
      totalQuestions: questions.length,
    };
  },
});

export const submitAttempt = mutation({
  args: {
    attemptId: v.id("attempts"),
    questionIds: v.array(v.id("questions")),
    perQuestion: v.array(
      v.object({
        earned: v.number(),
        points: v.optional(v.number()),
        status: v.union(
          v.literal("correct"),
          v.literal("partial"),
          v.literal("wrong"),
          v.literal("unanswered"),
        ),
      }),
    ),
    answerSets: v.optional(v.array(v.array(v.number()))),
    confidence: v.optional(
      v.array(
        v.union(
          v.literal("sure"),
          v.literal("guess"),
        ),
      ),
    ),
    totalPoints: v.optional(v.number()),
    earnedPoints: v.optional(v.number()),
    mark20: v.optional(v.number()),
  },
  handler: async (
    ctx,
    {
      attemptId,
      questionIds,
      perQuestion,
      answerSets,
      confidence,
      totalPoints,
      earnedPoints,
      mark20,
    },
  ) => {
    const attempt = await ctx.db.get("attempts", attemptId);
    if (!attempt) {
      throw new Error("attempt not found");
    }
    if (attempt.examId == null) {
      throw new Error("attempt has no examId");
    }
    const exam = await ctx.db.get("exams", attempt.examId);
    if (!exam) {
      throw new Error("exam not found");
    }
    const isOwner = (ctx as any).auth?.userId === attempt.userId;
    if (!isOwner) {
      throw new Error("unauthorized");
    }
    if (exam.published != true) {
      throw new Error("exam is not published");
    }
    if (isOwner) {
      await ctx.db.patch(attemptId, {
        status: "submitted",
        submittedAt: Date.now(),
        questionIds,
        perQuestion,
        answerSets,
        confidence,
        totalPoints,
        earnedPoints,
        mark20,
      });
      return true;
    }
    throw new Error("unauthorized");
  },
});

export const saveAnswer = mutation({
  args: {
    attemptId: v.id("attempts"),
    questionIndex: v.number(),
    optionIndex: v.number(),
  },
  handler: async (ctx, { attemptId, questionIndex, optionIndex }) => {
    const attempt = await ctx.db.get("attempts", attemptId);
    if (!attempt) {
      throw new Error("attempt not found");
    }
    const answers = attempt.answers;
    const next = [...answers];
    next[questionIndex] = optionIndex;
    await ctx.db.patch(attemptId, { answers: next });
    return true;
  },
});

export const getResult = query({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const a = await ctx.db.get("attempts", attemptId);
    if (!a) return null;
    const exam = a.examId
      ? await ctx.db.get("exams", a.examId)
      : undefined;
    const answerKeys =
      exam
        ? await ctx.db
            .query("questions")
            .withIndex("by_exam", (q) =>
              q.eq("examId", exam!._id),
            )
            .collect()
            .then((qs) =>
              qs.map((q) =>
                q.correctIndexes != null
                  ? q.correctIndexes
                  : [q.correctIndex],
              ),
            )
        : [];
    const perQuestion = a.perQuestion ?? [];
    const questionIds = a.questionIds ?? [];
    const answerSets = a.answerSets ?? [];
    const attempts = [];
    for (let i = 0; i < questionIds.length; i++) {
      const qid = questionIds[i];
      if (qid == null) continue;
      const chosen = answerSets[i] ?? [a.answers[i] ?? -1];
      const correct = answerKeys[i] ?? [];
      let status = "unanswered";
      let earned = 0;
      if (chosen.length === 0) {
        status = "unanswered";
      } else {
        const correctSet = new Set(correct);
        const chosenSet = new Set(chosen);
        let hitCount = 0;
        for (const c of chosen) {
          if (correctSet.has(c)) hitCount += 1;
        }
        const precision = chosenSet.size
          ? hitCount / chosenSet.size
          : 0;
        const recall = correctSet.size
          ? hitCount / correctSet.size
          : 0;
        if (hitCount === 0) {
          status = "wrong";
          earned = 0;
        } else if (precision === 1 && recall === 1) {
          status = "correct";
          earned = 1;
        } else {
          status = "partial";
          earned = 0.5 * (precision + recall);
        }
      }
      const row = perQuestion[i];
      attempts.push({
        questionId: qid as Id<"questions">,
        chosen,
        correct,
        status,
        earned: row?.earned ?? earned,
        points: row?.points,
      });
    }
    return {
      _id: a._id,
      examId: a.examId,
      userId: a.userId,
      status: a.status,
      startedAt: a.startedAt,
      endsAt: a.endsAt,
      submittedAt: a.submittedAt,
      score: a.score,
      questionIds,
      answerSets,
      perQuestion,
      totalPoints: a.totalPoints,
      earnedPoints: a.earnedPoints,
      mark20: a.mark20,
      wrongQuestionIds: a.wrongQuestionIds,
      confidence: a.confidence,
      mode: a.mode,
      viewMode: a.viewMode,
      limitMinutes: a.limitMinutes,
      examTitle: exam?.title ?? "exam",
      totalQuestions: questionIds.filter((q) => q != null)
        .length,
      attempts,
    };
  },
});

export const createExam = mutation({
  args: {
    title: v.string(),
    subject: v.optional(v.string()),
    durationMinutes: v.number(),
    questionCount: v.number(),
    published: v.optional(v.boolean()),
    yearId: v.optional(v.id("years")),
    moduleId: v.optional(v.id("modules")),
    kind: v.optional(
      v.union(
        v.literal("lecture"),
        v.literal("exam"),
        v.literal("legacy"),
      ),
    ),
    order: v.optional(v.number()),
    settings: v.optional(
      v.object({
        viewMode: v.optional(
          v.union(
            v.literal("slide"),
            v.literal("list"),
          ),
        ),
        timerEnabled: v.optional(v.boolean()),
        shuffleQuestions: v.optional(v.boolean()),
        shuffleOptions: v.optional(v.boolean()),
        randomCount: v.optional(v.number()),
        instantFeedback: v.optional(v.boolean()),
        gradingMode: v.optional(
          v.union(
            v.literal("strict"),
            v.literal("partial"),
            v.literal("negative"),
            v.literal("all_or_nothing"),
            v.literal("general"),
          ),
        ),
        penalty: v.optional(v.number()),
        passMark: v.optional(v.number()),
      }),
    ),
    sections: v.optional(
      v.array(
        v.object({
          title: v.string(),
          minutes: v.number(),
          count: v.number(),
        }),
      ),
    ),
    termId: v.optional(v.id("terms")),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const examId = await ctx.db.insert("exams", {
      ...args,
      published: args.published ?? false,
    });
    return examId;
  },
});

export const updateExamSettings = mutation({
  args: {
    examId: v.id("exams"),
    settings: v.object({
      viewMode: v.optional(
        v.union(
          v.literal("slide"),
          v.literal("list"),
        ),
      ),
      timerEnabled: v.optional(v.boolean()),
      shuffleQuestions: v.optional(v.boolean()),
      shuffleOptions: v.optional(v.boolean()),
      randomCount: v.optional(v.number()),
      instantFeedback: v.optional(v.boolean()),
      gradingMode: v.optional(
        v.union(
          v.literal("strict"),
          v.literal("partial"),
          v.literal("negative"),
          v.literal("all_or_nothing"),
          v.literal("general"),
        ),
      ),
      penalty: v.optional(v.number()),
      passMark: v.optional(v.number()),
    }),
  },
  handler: async (ctx, { examId, settings }) => {
    const exam = await ctx.db.get("exams", examId);
    if (!exam) {
      throw new Error("exam not found");
    }
    await ctx.db.patch(examId, { settings });
    return true;
  },
});

export const createExamFromLectures = mutation({
  args: {
    moduleId: v.id("modules"),
    title: v.string(),
    subject: v.optional(v.string()),
    durationMinutes: v.number(),
    questionCount: v.number(),
    published: v.optional(v.boolean()),
  },
  handler: async (
    ctx,
    {
      moduleId,
      title,
      subject,
      durationMinutes,
      questionCount,
      published,
    },
  ) => {
    const examId = await ctx.db.insert("exams", {
      title,
      subject,
      durationMinutes,
      questionCount,
      published: published ?? false,
      moduleId,
      kind: "lecture",
    });
    return examId;
  },
});

export const trashExam = mutation({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const exam = await ctx.db.get("exams", examId);
    if (!exam) {
      throw new Error("exam not found");
    }
    await ctx.db.patch(examId, { deletedAt: Date.now() });
    return true;
  },
});

export const renameYear = mutation({
  args: { yearId: v.id("years"), title: v.string() },
  handler: async (ctx, { yearId, title }) => {
    const year = await ctx.db.get("years", yearId);
    if (!year) {
      throw new Error("year not found");
    }
    await ctx.db.patch(yearId, { title });
    return true;
  },
});

export const removeYear = mutation({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const year = await ctx.db.get("years", yearId);
    if (!year) {
      throw new Error("year not found");
    }
    await ctx.db.delete(yearId);
    return true;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const module = await ctx.db.get("modules", moduleId);
    if (!module) return null;
    const allExams = await ctx.db.query("exams").collect();
    const exams = allExams.filter((e) => e.moduleId === module._id);
    return { ...module, exams };
  },
});

export const createTerm = mutation({
  args: {
    moduleId: v.id("modules"),
    title: v.string(),
    order: v.number(),
  },
  handler: async (ctx, { moduleId, title, order }) => {
    return await ctx.db.insert("terms", {
      moduleId,
      title,
      order,
    });
  },
});

export const updateTerm = mutation({
  args: {
    termId: v.id("terms"),
    title: v.optional(v.string()),
    order: v.optional(v.number()),
  },
  handler: async (ctx, { termId, title, order }) => {
    const term = await ctx.db.get("terms", termId);
    if (!term) {
      throw new Error("term not found");
    }
    await ctx.db.patch(termId, { title, order });
    return true;
  },
});

export const removeModule = mutation({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const module = await ctx.db.get("modules", moduleId);
    if (!module) {
      throw new Error("module not found");
    }
    await ctx.db.delete(moduleId);
    return true;
  },
});

export const setExamTerm = mutation({
  args: { examId: v.id("exams"), termId: v.id("terms") },
  handler: async (ctx, { examId, termId }) => {
    const exam = await ctx.db.get("exams", examId);
    if (!exam) {
      throw new Error("exam not found");
    }
    await ctx.db.patch(examId, { termId });
    return true;
  },
});

export const listExams = query({
  args: { moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { moduleId }) => {
    const examsHeap =
      moduleId != null
        ? (await ctx.db
            .query("exams")
            .withIndex("by_published", (q) => q.eq("published", undefined))
            .collect())
        : await ctx.db.query("exams").collect();
    const exams = examsHeap.filter(
      (e) =>
        !e.deletedAt &&
        (moduleId == null || (e as any).moduleId === moduleId),
    );
    return exams
      .filter((e) => !e.deletedAt)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  },
});

export const listYears = query({
  args: {},
  handler: async (ctx) => {
    const years = await ctx.db.query("years").collect();
    return years.sort((a, b) => a.order - b.order);
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const year = await ctx.db.get("years", yearId);
    if (!year) return null;
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) =>
        q.eq("yearId", year._id),
      )
      .collect();
    return { ...year, modules };
  },
});

export const getExam = query({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const exam = await ctx.db.get("exams", examId);
    if (!exam) return null;
    return exam;
  },
});

export const saveQuestions = mutation({
  args: {
    examId: v.id("exams"),
    questions: v.array(
      v.object({
        _id: v.optional(v.id("questions")),
        order: v.number(),
        prompt: v.string(),
        options: v.array(v.string()),
        correctIndex: v.number(),
        correctIndexes: v.optional(v.array(v.number())),
        multi: v.optional(v.boolean()),
        explanation: v.optional(v.string()),
        difficulty: v.optional(
          v.union(
            v.literal("easy"),
            v.literal("medium"),
            v.literal("hard"),
          ),
        ),
        points: v.optional(v.number()),
        tags: v.optional(v.array(v.string())),
      }),
    ),
  },
  handler: async (ctx, { examId, questions }) => {
    const exam = await ctx.db.get("exams", examId);
    if (!exam) {
      throw new Error("exam not found");
    }
    for (const q of questions) {
      if (q._id) {
        const existing = await ctx.db.get("questions", q._id);
        if (existing && existing.examId === examId) {
          await ctx.db.patch(q._id, {
            order: q.order,
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
            correctIndexes: q.correctIndexes,
            multi: q.multi,
            explanation: q.explanation,
            difficulty: q.difficulty,
            points: q.points,
            tags: q.tags,
          });
        }
      } else {
        await ctx.db.insert("questions", {
          ...q,
          examId,
        });
      }
    }
    return true;
  },
});

export const setExamPublished = mutation({
  args: { examId: v.id("exams"), published: v.boolean() },
  handler: async (ctx, { examId, published }) => {
    const exam = await ctx.db.get("exams", examId);
    if (!exam) {
      throw new Error("exam not found");
    }
    await ctx.db.patch(examId, { published });
    return true;
  },
});

export const trashQuestion = mutation({
  args: { questionId: v.id("questions") },
  handler: async (ctx, { questionId }) => {
    const q = await ctx.db.get("questions", questionId);
    if (!q) {
      throw new Error("question not found");
    }
    await ctx.db.patch(questionId, { deletedAt: Date.now() });
    return true;
  },
});

export const listMyPendingPayments = query({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const payments = await ctx.db
      .query("payments")
      .withIndex("by_user", (q) =>
        q.eq("userId", userId),
      )
      .collect();
    return payments.filter((p) => p.status === "pending");
  },
});

export const recordPendingPayment = mutation({
  args: {
    userId: v.id("users"),
    chargilyCheckoutId: v.string(),
    amountPaid: v.number(),
    currency: v.string(),
    paidAt: v.number(),
    accessUntil: v.number(),
    yearId: v.optional(v.id("years")),
    seats: v.optional(v.number()),
  },
  handler: async (
    ctx,
    {
      userId,
      chargilyCheckoutId,
      amountPaid,
      currency,
      paidAt,
      accessUntil,
      yearId,
      seats,
    },
  ) => {
    const paymentId = await ctx.db.insert("payments", {
      userId,
      chargilyCheckoutId,
      amountPaid,
      currency,
      paidAt,
      accessUntil,
      yearId,
      seats,
      status: "pending",
    });
    return paymentId;
  },
});

export const verifyLatestPendingCharge = mutation({
  args: {
    userId: v.id("users"),
    chargilyPaymentId: v.string(),
  },
  handler: async (ctx, { userId, chargilyPaymentId }) => {
    const payments = await ctx.db
      .query("payments")
      .withIndex("by_user", (q) =>
        q.eq("userId", userId),
      )
      .collect();
    const pendingPayments = payments.filter(
      (p) =>
        p.status === "pending" &&
        ((p as any).chargilyPaymentId === chargilyPaymentId ||
          (p as any).chargilyCheckoutId === chargilyPaymentId),
    );
    if (pendingPayments.length === 0) {
      throw new Error("pending payment not found");
    }
    const payment = pendingPayments[0];
    await ctx.db.patch(payment._id, {
      chargilyPaymentId,
      status: "paid",
      paidAt: Date.now(),
      accessUntil: Math.max(
        payment.accessUntil,
        Date.now() +
          365 * 24 * 60 * 60 * 1000,
      ),
    });
    const user = await ctx.db.get("users", userId);
    if (user) {
      await ctx.db.patch(user._id, {
        accessUntil: Math.max(
          user.accessUntil ?? 0,
          Date.now() +
            365 * 24 * 60 * 60 * 1000,
        ),
      });
    }
    return true;
  },
});

export const restoreExam = mutation({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const exam = await ctx.db.get("exams", examId);
    if (!exam) {
      throw new Error("exam not found");
    }
    await ctx.db.patch(examId, { deletedAt: undefined });
    return true;
  },
});

export const removeExam = mutation({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const exam = await ctx.db.get("exams", examId);
    if (!exam) {
      throw new Error("exam not found");
    }
    if (exam.deletedAt == null) {
      await ctx.db.patch(examId, {
        deletedAt: Date.now(),
      });
    } else {
      await ctx.db.delete(examId);
    }
    return true;
  },
});

export const restoreQuestion = mutation({
  args: { questionId: v.id("questions") },
  handler: async (ctx, { questionId }) => {
    const q = await ctx.db.get("questions", questionId);
    if (!q) {
      throw new Error("question not found");
    }
    await ctx.db.patch(questionId, { deletedAt: undefined });
    return true;
  },
});

export const purgeQuestion = mutation({
  args: { questionId: v.id("questions") },
  handler: async (ctx, { questionId }) => {
    const q = await ctx.db.get("questions", questionId);
    if (!q) {
      throw new Error("question not found");
    }
    if (q.deletedAt != null) {
      await ctx.db.delete(questionId);
    }
    return true;
  },
});

export const listTrashedExams = query({
  args: {},
  handler: async (ctx) => {
    const exams = await ctx.db.query("exams").collect();
    return exams.filter((e) => e.deletedAt != null);
  },
});

export const listTrashedQuestions = query({
  args: { examId: v.optional(v.id("exams")) },
  handler: async (ctx, { examId }) => {
    const qs =
      examId != null
        ? await ctx.db
            .query("questions")
            .withIndex("by_exam", (q) =>
              q.eq("examId", examId),
            )
            .collect()
        : await ctx.db.query("questions").collect();
    return qs.filter((q) => q.deletedAt != null);
  },
});

export const getStudentExam = query({
  args: {
    examId: v.id("exams"),
    userId: v.id("users"),
  },
  handler: async (ctx, { examId, userId }) => {
    const exam = await ctx.db.get("exams", examId);
    if (!exam) return null;
    const attempts = await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (q) =>
        q.eq("examId", examId).eq("userId", userId),
      )
      .collect();
    return { exam, attempts };
  },
});

export const getAccessState = query({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const user = await ctx.db.get("users", userId);
    if (!user) return { hasAccess: false };
    const now = Date.now();
    const hasPass =
      user.passes?.some(
        (p) => p.accessUntil > now && p.yearId != null,
      ) ?? false;
    const hasAllAccess =
      user.accessUntil != null && user.accessUntil > now;
    return {
      hasAccess: hasPass || hasAllAccess || user.appRole === "admin",
      accessUntil: user.accessUntil,
      passes: user.passes ?? [],
      appRole: user.appRole,
    };
  },
});
