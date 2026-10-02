import { getAuthUserId } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { canAccessYear, hasAnyPass } from "./access";

/**
 * Revision loop: the "missed questions" notebook, the spaced-repetition due
 * list, full-text search across the bank, and student reports on faulty items.
 *
 * Answer keys are stripped here exactly as in getStudentExam — a notebook that
 * leaked the key would be a worse leak than the paper itself.
 */

async function requireUser(ctx: any): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  return userId;
}

/** The notebook is the student's own history: any live year pass unlocks it. */
async function hasPass(ctx: any, userId: Id<"users">): Promise<boolean> {
  const user = await ctx.db.get(userId);
  if (!user) return false;
  return hasAnyPass(user);
}

/** Question doc without the answer key. */
type SafeQuestion = Omit<Doc<"questions">, "correctIndex" | "correctIndexes" | "explanation">;

function safe(q: Doc<"questions">): SafeQuestion {
  const { correctIndex, correctIndexes, explanation, ...rest } = q;
  return rest;
}

export type NotebookRow = {
  question: SafeQuestion;
  examId: Id<"exams">;
  examTitle: string;
  moduleId: Id<"modules"> | null;
  misses: number;
  streak: number;
  nextReviewAt: number;
  due: boolean;
};

/**
 * Every question this student got wrong or only partly right, worst first.
 * `dueOnly` narrows it to the spaced-repetition schedule that is due today.
 */
export const getMissedQuestions = query({
  args: {
    dueOnly: v.optional(v.boolean()),
    moduleId: v.optional(v.id("modules")),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, { dueOnly, moduleId, limit }) => {
    const userId = await requireUser(ctx);
    if (!(await hasPass(ctx, userId))) return { rows: [] as NotebookRow[], dueCount: 0 };

    const states = await ctx.db
      .query("reviewStates")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const now = Date.now();

    const exams = new Map(
      (await ctx.db.query("exams").collect()).map((e) => [e._id, e] as const),
    );
    const modules = new Map(
      (await ctx.db.query("modules").collect()).map((m) => [m._id, m] as const),
    );

    const rows: NotebookRow[] = [];
    for (const s of states) {
      if (s.misses <= 0) continue;
      const exam = exams.get(s.examId);
      if (!exam || exam.deletedAt !== undefined) continue;
      const mod = exam.moduleId ? modules.get(exam.moduleId) : undefined;
      if (moduleId && mod?._id !== moduleId) continue;
      const q = await ctx.db.get(s.questionId);
      if (!q || q.deletedAt !== undefined) continue;
      rows.push({
        question: safe(q),
        examId: exam._id,
        examTitle: exam.title,
        moduleId: exam.moduleId ?? null,
        misses: s.misses,
        streak: s.streak,
        nextReviewAt: s.nextReviewAt,
        due: s.nextReviewAt <= now,
      });
    }

    // Worst offenders first, then the ones that are due.
    rows.sort((a, b) => b.misses - a.misses || a.nextReviewAt - b.nextReviewAt);
    const dueCount = rows.filter((r) => r.due).length;
    const filtered = dueOnly ? rows.filter((r) => r.due) : rows;
    return { rows: filtered.slice(0, limit ?? 200), dueCount };
  },
});

/**
 * The student's unfinished runs, so the dashboard can offer to resume one
 * instead of silently dealing a fresh paper.
 */
export const listUnfinishedRuns = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    if (!(await hasPass(ctx, userId))) return [];
    const attempts = await ctx.db
      .query("attempts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const live = attempts.filter(
      (a) => a.status === "in_progress" && (a.perQuestion?.length ?? 0) === 0,
    );
    const exams = new Map(
      (await ctx.db.query("exams").collect()).map((e) => [e._id, e] as const),
    );
    return live
      .map((a) => ({
        attemptId: a._id,
        examId: a.examId ?? null,
        startedAt: a.startedAt,
        isMock: !!a.mockTitle,
        title: a.mockTitle ?? (a.examId ? exams.get(a.examId)?.title : undefined) ?? "",
        answered: (a.answerSets ?? []).filter((s) => s.length > 0).length,
        total: (a.questionIds ?? []).length,
      }))
      .sort((a, b) => b.startedAt - a.startedAt)
      .slice(0, 3);
  },
});

/** Just the counters, for the dashboard card. */
export const getReviewSummary = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    if (!(await hasPass(ctx, userId))) return { missed: 0, due: 0 };
    const states = await ctx.db
      .query("reviewStates")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const now = Date.now();
    let missed = 0;
    let due = 0;
    for (const s of states) {
      if (s.misses <= 0) continue;
      missed += 1;
      if (s.nextReviewAt <= now) due += 1;
    }
    return { missed, due };
  },
});

/**
 * Search the whole bank by prompt, option text and tags. Students see the paper
 * without keys; admins additionally get the key so they can spot a bad item.
 */
export const searchQuestions = query({
  args: {
    text: v.optional(v.string()),
    moduleId: v.optional(v.id("modules")),
    examId: v.optional(v.id("exams")),
    difficulty: v.optional(v.union(v.literal("easy"), v.literal("medium"), v.literal("hard"))),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, { text, moduleId, examId, difficulty, limit }) => {
    const userId = await requireUser(ctx);
    if (!(await hasPass(ctx, userId))) return [];

    const exams = new Map(
      (await ctx.db.query("exams").collect())
        .filter((e) => e.deletedAt === undefined)
        .map((e) => [e._id, e] as const),
    );
    const modules = new Map(
      (await ctx.db.query("modules").collect()).map((m) => [m._id, m] as const),
    );
    const user = await ctx.db.get(userId);
    const isAdmin = user?.appRole === "admin";
    // Search only reaches the years the student holds a pass for, so it cannot
    // be used to browse content they have not bought.
    if (!isAdmin) {
      for (const [id, e] of exams) {
        if (!canAccessYear(user, e.yearId as Id<"years"> | undefined)) exams.delete(id);
      }
    }

    const questions = await ctx.db.query("questions").collect();
    const needle = (text ?? "").trim().toLowerCase();

    const out: {
      question: Doc<"questions"> | SafeQuestion;
      examId: Id<"exams">;
      examTitle: string;
      moduleId: Id<"modules"> | null;
      key: number[] | null;
    }[] = [];
    for (const q of questions) {
      if (q.deletedAt !== undefined) continue;
      const exam = exams.get(q.examId);
      if (!exam) continue;
      if (examId && q.examId !== examId) continue;
      if (moduleId) {
        const mod = exam.moduleId ? modules.get(exam.moduleId) : undefined;
        if (mod?._id !== moduleId) continue;
      }
      if (difficulty && (q.difficulty ?? "medium") !== difficulty) continue;
      if (needle) {
        const hay = [q.prompt, ...(q.options ?? []), ...(q.tags ?? [])]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(needle)) continue;
      }
      out.push({
        question: isAdmin ? q : safe(q),
        examId: exam._id,
        examTitle: exam.title,
        moduleId: exam.moduleId ?? null,
        key: isAdmin
          ? q.multi && q.correctIndexes?.length
            ? q.correctIndexes
            : [q.correctIndex]
          : null,
      });
      if (out.length >= (limit ?? 50)) break;
    }
    return out;
  },
});

/** Modules the student can filter by, for the search and notebook filters. */
export const listFilterModules = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    const user = await ctx.db.get(userId);
    if (!user || !hasAnyPass(user)) return [];
    const exams = await ctx.db.query("exams").collect();
    // Only offer filters for modules the student can actually open.
    const used = new Set(
      exams
        .filter(
          (e) =>
            e.deletedAt === undefined &&
            (user.appRole === "admin" || canAccessYear(user, e.yearId as Id<"years"> | undefined)),
        )
        .map((e) => e.moduleId),
    );
    return (await ctx.db.query("modules").collect())
      .filter((m) => used.has(m._id))
      .map((m) => ({ _id: m._id, title: m.title }));
  },
});

/** Flag a question as faulty (bad key, typo, ambiguous wording). */
export const reportQuestion = mutation({
  args: {
    questionId: v.id("questions"),
    examId: v.id("exams"),
    reason: v.optional(v.string()),
    chosen: v.optional(v.array(v.number())),
  },
  handler: async (ctx, { questionId, examId, reason, chosen }) => {
    const userId = await requireUser(ctx);
    if (!(await hasPass(ctx, userId))) throw new Error("No active pass");
    // One open report per student per question.
    const existing = await ctx.db
      .query("questionReports")
      .withIndex("by_question", (q) => q.eq("questionId", questionId))
      .collect();
    if (existing.some((r) => r.userId === userId && r.status === "open")) return;
    await ctx.db.insert("questionReports", {
      questionId,
      examId,
      userId,
      reason: reason?.slice(0, 500),
      chosen,
      createdAt: Date.now(),
      status: "open" as const,
    });
  },
});

/** Has this student already flagged these questions? */
export const listMyReportedIds = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    const mine = await ctx.db
      .query("questionReports")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const open = new Set(
      mine.filter((r) => r.status === "open").map((r) => r.questionId as string),
    );
    return [...open];
  },
});
