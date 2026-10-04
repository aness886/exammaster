import { getAuthUserId } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { buildCohortBreakdown, findMislabelled } from "./cohortAnalytics";

/**
 * Admin-only content quality tools: the question health report and the inbox of
 * student reports on faulty items.
 *
 * Item difficulty is the share of graded attempts that got the question right;
 * a question under ~25% or over ~95% is flagged, because those are the ones that
 * are either broken or free marks.
 */

async function requireAdmin(ctx: any): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  const user = await ctx.db.get(userId);
  if (user?.appRole !== "admin") throw new Error("Admins only");
  return userId;
}

export type HealthRow = {
  questionId: Id<"questions">;
  examId: Id<"exams">;
  examTitle: string;
  prompt: string;
  difficulty: "easy" | "medium" | "hard";
  attempts: number;
  correct: number;
  /** Share graded correct, 0..1. */
  successRate: number;
  flag: "tooHard" | "tooEasy" | "ok" | "unseen";
};

/**
 * Per-question performance across every graded paper. Sorted worst-first so the
 * broken items are the first thing an admin sees.
 */
export const getQuestionHealth = query({
  args: { examId: v.optional(v.id("exams")), limit: v.optional(v.number()) },
  handler: async (ctx, { examId, limit }) => {
    await requireAdmin(ctx);

    const exams = new Map(
      (await ctx.db.query("exams").collect())
        .filter((e) => e.deletedAt === undefined)
        .map((e) => [e._id, e] as const),
    );
    const questions = await ctx.db.query("questions").collect();

    // attempts + correct per question id, from every submitted attempt.
    const seen = new Map<string, { attempts: number; correct: number }>();
    for (const a of await ctx.db.query("attempts").collect()) {
      if (a.status !== "submitted") continue;
      const results = a.perQuestion ?? [];
      (a.questionIds ?? []).forEach((id, i) => {
        const r = results[i];
        if (!r || r.status === "unanswered") return;
        const row = seen.get(id as string) ?? { attempts: 0, correct: 0 };
        row.attempts += 1;
        if (r.status === "correct") row.correct += 1;
        seen.set(id as string, row);
      });
    }

    const rows: HealthRow[] = [];
    for (const q of questions) {
      if (q.deletedAt !== undefined) continue;
      const exam = exams.get(q.examId);
      if (!exam) continue;
      if (examId && q.examId !== examId) continue;
      const stat = seen.get(q._id as string);
      const attempts = stat?.attempts ?? 0;
      const correct = stat?.correct ?? 0;
      const rate = attempts > 0 ? correct / attempts : -1;
      rows.push({
        questionId: q._id,
        examId: q.examId,
        examTitle: exam.title,
        prompt: q.prompt,
        difficulty: q.difficulty ?? "medium",
        attempts,
        correct,
        successRate: rate,
        flag:
          rate < 0
            ? "unseen"
            : rate < 0.25
              ? "tooHard"
              : rate > 0.95
                ? "tooEasy"
                : "ok",
      });
    }

    // Worst first, then the free marks, then everything never attempted.
    const rank = { tooHard: 0, tooEasy: 1, unseen: 2, ok: 3 } as const;
    rows.sort((a, b) => {
      if (rank[a.flag] !== rank[b.flag]) return rank[a.flag] - rank[b.flag];
      return a.successRate - b.successRate;
    });
    return rows.slice(0, limit ?? 200);
  },
});

/** Totals for the header of the health panel. */
export const getHealthSummary = query({
  args: {},
  handler: async (ctx) => {
    const rows = await getQuestionHealthHandler(ctx);
    return {
      total: rows.length,
      tooHard: rows.filter((r) => r.flag === "tooHard").length,
      tooEasy: rows.filter((r) => r.flag === "tooEasy").length,
      unseen: rows.filter((r) => r.flag === "unseen").length,
      ok: rows.filter((r) => r.flag === "ok").length,
    };
  },
});

/**
 * How the whole student body is doing, per module and per paper, plus the
 * questions whose results contradict their difficulty label.
 *
 * The mislabelled list is the actionable half: an "easy" question that almost
 * nobody gets right is usually a wrong answer key, not a hard paper. The
 * aggregation rules and that judgement both live in cohortAnalytics.ts, where
 * they are unit tested.
 */
export const getCohortAnalytics = query({
  args: { examId: v.optional(v.id("exams")) },
  handler: async (ctx, { examId }) => {
    await requireAdmin(ctx);

    const exams = new Map(
      ((await ctx.db.query("exams").collect()) as Doc<"exams">[])
        .filter((e) => e.deletedAt === undefined)
        .map((e) => [e._id, e] as const),
    );
    const questions = (await ctx.db.query("questions").collect()) as Doc<"questions">[];
    const modules = new Map(
      (await ctx.db.query("modules").collect()).map((m) => [m._id, m] as const),
    );
    const years = new Map(
      (await ctx.db.query("years").collect()).map((y) => [y._id, y] as const),
    );

    // attempts + correct per question, across every graded paper.
    const seen = new Map<string, { attempts: number; correct: number }>();
    for (const a of (await ctx.db.query("attempts").collect()) as Doc<"attempts">[]) {
      if (a.status !== "submitted") continue;
      const results = a.perQuestion ?? [];
      (a.questionIds ?? []).forEach((id: Id<"questions">, i: number) => {
        const r = results[i];
        if (!r || r.status === "unanswered") return;
        const row = seen.get(id as string) ?? { attempts: 0, correct: 0 };
        row.attempts += 1;
        if (r.status === "correct") row.correct += 1;
        seen.set(id as string, row);
      });
    }

    // Group questions by module where one exists, else by paper, so legacy
    // exams without a module still appear somewhere.
    const byModule = new Map<string, { title: string; yearTitle: string; ids: Id<"questions">[] }>();
    const byPaper = new Map<string, { title: string; ids: Id<"questions">[] }>();
    const mislabelInput: Parameters<typeof findMislabelled>[0] = [];

    for (const q of questions) {
      if (q.deletedAt !== undefined) continue;
      const exam = exams.get(q.examId);
      if (!exam) continue;
      if (examId && q.examId !== examId) continue;

      const mod = exam.moduleId ? modules.get(exam.moduleId) : undefined;
      if (mod) {
        const key = mod._id as string;
        const g = byModule.get(key) ?? {
          title: mod.title,
          yearTitle: years.get(mod.yearId)?.title ?? "",
          ids: [],
        };
        g.ids.push(q._id);
        byModule.set(key, g);
      } else {
        const key = exam._id as string;
        const g = byPaper.get(key) ?? { title: exam.title, ids: [] };
        g.ids.push(q._id);
        byPaper.set(key, g);
      }

      const stat = seen.get(q._id as string);
      mislabelInput.push({
        questionId: q._id,
        examTitle: exam.title,
        prompt: q.prompt,
        difficulty: q.difficulty ?? "medium",
        attempts: stat?.attempts ?? 0,
        correct: stat?.correct ?? 0,
      });
    }

    const resultFor = (ids: Id<"questions">[]) =>
      ids.map((id) => {
        const q = questions.find((x) => x._id === id)!;
        const stat = seen.get(id as string);
        return {
          attempts: stat?.attempts ?? 0,
          correct: stat?.correct ?? 0,
          difficulty: q.difficulty ?? ("medium" as const),
        };
      });

    const modules_ = buildCohortBreakdown(
      [...byModule.entries()].map(([key, g]) => ({
        key,
        title: g.title,
        yearTitle: g.yearTitle,
        results: resultFor(g.ids),
      })),
    );
    const papers = buildCohortBreakdown(
      [...byPaper.entries()].map(([key, g]) => ({
        key,
        title: g.title,
        results: resultFor(g.ids),
      })),
    );

    return { modules: modules_, papers, mislabelled: findMislabelled(mislabelInput) };
  },
});

async function getQuestionHealthHandler(ctx: any): Promise<HealthRow[]> {
  // Shared implementation so the summary and the list can't drift apart.
  const exams = new Map(
    ((await ctx.db.query("exams").collect()) as Doc<"exams">[])
      .filter((e) => e.deletedAt === undefined)
      .map((e) => [e._id, e] as const),
  );
  const questions = (await ctx.db.query("questions").collect()) as Doc<"questions">[];
  const seen = new Map<string, { attempts: number; correct: number }>();
  const attempts = (await ctx.db.query("attempts").collect()) as Doc<"attempts">[];
  for (const a of attempts) {
    if (a.status !== "submitted") continue;
    const results = a.perQuestion ?? [];
    (a.questionIds ?? []).forEach((id: Id<"questions">, i: number) => {
      const r = results[i];
      if (!r || r.status === "unanswered") return;
      const row = seen.get(id as string) ?? { attempts: 0, correct: 0 };
      row.attempts += 1;
      if (r.status === "correct") row.correct += 1;
      seen.set(id as string, row);
    });
  }
  const rows: HealthRow[] = [];
  for (const q of questions) {
    if (q.deletedAt !== undefined) continue;
    const exam = exams.get(q.examId);
    if (!exam) continue;
    const stat = seen.get(q._id as string);
    const attempts = stat?.attempts ?? 0;
    const correct = stat?.correct ?? 0;
    const rate = attempts > 0 ? correct / attempts : -1;
    rows.push({
      questionId: q._id,
      examId: q.examId,
      examTitle: exam.title,
      prompt: q.prompt,
      difficulty: q.difficulty ?? "medium",
      attempts,
      correct,
      successRate: rate,
      flag:
        rate < 0
          ? "unseen"
          : rate < 0.25
            ? "tooHard"
            : rate > 0.95
              ? "tooEasy"
              : "ok",
    });
  }
  return rows;
}

// ------------------------------------------------------------- report inbox

export const listOpenReports = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const reports = await ctx.db.query("questionReports").collect();
    const open = reports.filter((r) => r.status === "open");
    const users = new Map(
      (await ctx.db.query("users").collect()).map((u) => [u._id, u] as const),
    );
    const questions = new Map(
      (await ctx.db.query("questions").collect()).map((q) => [q._id, q] as const),
    );
    const exams = new Map(
      (await ctx.db.query("exams").collect()).map((e) => [e._id, e] as const),
    );
    return open
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((r) => ({
        _id: r._id,
        createdAt: r.createdAt,
        reason: r.reason ?? "",
        chosen: r.chosen ?? [],
        student: users.get(r.userId)?.name ?? users.get(r.userId)?.email ?? "—",
        prompt: questions.get(r.questionId)?.prompt ?? "(deleted question)",
        key:
          questions.get(r.questionId)?.multi &&
          questions.get(r.questionId)?.correctIndexes?.length
            ? questions.get(r.questionId)!.correctIndexes!
            : [questions.get(r.questionId)?.correctIndex ?? -1],
        examTitle: exams.get(r.examId)?.title ?? "—",
        examId: r.examId,
        questionId: r.questionId,
      }));
  },
});

export const resolveReport = mutation({
  args: { reportId: v.id("questionReports") },
  handler: async (ctx, { reportId }) => {
    await requireAdmin(ctx);
    await ctx.db.patch(reportId, { status: "resolved", resolvedAt: Date.now() });
  },
});
