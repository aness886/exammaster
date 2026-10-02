import { getAuthUserId } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { canAccessYear, hasAnyPass } from "./access";

/**
 * Concours blanc: a generated mock paper that draws questions from several
 * modules at once and is graded exactly like a real one (20 points, the
 * wrong-cancels-right rule, the same countdown / stopwatch).
 *
 * The drawn questions are real question docs, so nothing is copied; the attempt
 * carries its own key list which is never sent to the browser.
 */

async function requireUser(ctx: any): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  return userId;
}

async function hasPass(ctx: any, userId: Id<"users">): Promise<boolean> {
  const user = await ctx.db.get(userId);
  if (!user) return false;
  return hasAnyPass(user);
}

function keyOf(q: Doc<"questions">): number[] {
  if (q.multi && q.correctIndexes && q.correctIndexes.length > 0) return q.correctIndexes;
  return [q.correctIndex];
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** What the generator page needs: the modules the student can draw from. */
export const listMockSources = query({
  args: { yearId: v.optional(v.id("years")) },
  handler: async (ctx, { yearId }) => {
    const userId = await requireUser(ctx);
    const user = await ctx.db.get(userId);
    if (!user || !hasAnyPass(user)) return [];
    // A mock may only be built from years the student holds a pass for.
    if (yearId && !canAccessYear(user, yearId)) return [];

    const modules = await ctx.db.query("modules").collect();
    const scope = new Set(
      modules
        .filter((m) => (yearId ? m.yearId === yearId : canAccessYear(user, m.yearId)))
        .map((m) => m._id as string),
    );
    const exams = await ctx.db.query("exams").collect();
    const counts = new Map<string, number>();
    for (const e of exams) {
      if (e.published === false || e.deletedAt !== undefined) continue;
      if (!e.moduleId || !scope.has(e.moduleId)) continue;
      counts.set(e.moduleId, (counts.get(e.moduleId) ?? 0) + (e.questionCount || 0));
    }

    return modules
      .filter((m) => scope.has(m._id) && (counts.get(m._id) ?? 0) > 0)
      .map((m) => ({
        moduleId: m._id,
        title: m.title,
        available: counts.get(m._id) ?? 0,
      }));
  },
});

/** Build the mock: N questions per selected module, timed, graded like a paper. */
export const startMockAttempt = mutation({
  args: {
    moduleIds: v.array(v.id("modules")),
    perModule: v.optional(v.number()),
    totalMinutes: v.optional(v.number()),
    viewMode: v.optional(v.union(v.literal("slide"), v.literal("list"))),
    timeMode: v.optional(v.union(v.literal("countdown"), v.literal("stopwatch"))),
  },
  handler: async (ctx, { moduleIds, perModule, totalMinutes, viewMode, timeMode }) => {
    const userId = await requireUser(ctx);
    const user = await ctx.db.get(userId);
    if (!user || !hasAnyPass(user)) {
      throw new Error("Your year pass has expired or hasn't been purchased yet.");
    }
    if (moduleIds.length === 0) throw new Error("Pick at least one module.");

    const wanted = Math.max(1, Math.min(20, Math.round(perModule ?? 5)));
    const allModules = await ctx.db.query("modules").collect();
    // Reject modules from years this student hasn't paid for, even if the id
    // was passed in by hand.
    for (const id of moduleIds) {
      const mod = allModules.find((m) => m._id === id);
      if (mod && !canAccessYear(user, mod.yearId)) {
        throw new Error("That module belongs to a year you don't have a pass for.");
      }
    }
    const exams = await ctx.db.query("exams").collect();
    const allowed = new Set(moduleIds as unknown as string[]);
    const pool = exams.filter(
      (e) => e.published !== false && e.deletedAt === undefined && e.moduleId && allowed.has(e.moduleId),
    );

    const picked: { id: Id<"questions">; key: number[] }[] = [];
    for (const exam of pool) {
      const qs = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", exam._id))
        .collect();
      const live = qs.filter((q) => q.deletedAt === undefined);
      for (const q of shuffle(live).slice(0, wanted)) picked.push({ id: q._id, key: keyOf(q) });
    }
    if (picked.length === 0) throw new Error("No published questions in those modules yet.");

    const now = Date.now();
    const clock = timeMode ?? "countdown";
    const minutes = Math.max(1, Math.min(600, Math.round(totalMinutes ?? 30)));
    const endsAt =
      clock === "countdown" ? now + minutes * 60_000 : now + 24 * 60 * 60 * 1000;

    const modules = allModules;
    const names = moduleIds
      .map((id) => modules.find((m) => m._id === id)?.title)
      .filter(Boolean)
      .join(" · ");

    // Supersede any unfinished run so a mock never leaves a stale resumable row.
    for (const a of await ctx.db
      .query("attempts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()) {
      if (a.status === "in_progress" && (a.perQuestion?.length ?? 0) === 0) {
        await ctx.db.patch(a._id, { status: "abandoned" });
      }
    }

    return await ctx.db.insert("attempts", {
      userId,
      status: "in_progress",
      startedAt: now,
      endsAt,
      answers: new Array(picked.length).fill(null),
      answerSets: picked.map(() => [] as number[]),
      questionIds: picked.map((p) => p.id),
      mode: "exam",
      viewMode: viewMode ?? "slide",
      timeMode: clock,
      limitMinutes: clock === "countdown" ? minutes : undefined,
      mockTitle: `Concours blanc — ${names}`,
      mockKeys: picked.map((p) => p.key),
    });
  },
});

/**
 * The paper for a run, read straight off the attempt's snapshot so a mock works
 * exactly like a real exam. Answer keys are stripped; the mock key lives only on
 * the server and is read by submitAttempt.
 */
export const getAttemptPaper = query({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await requireUser(ctx);
    if (!(await hasPass(ctx, userId))) return null;
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) return null;

    const ids = attempt.questionIds ?? [];
    const questions: {
      _id: string;
      prompt: string;
      options: string[];
      multi: boolean;
      difficulty?: "easy" | "medium" | "hard";
      tags?: string[];
    }[] = [];
    for (const id of ids) {
      const q = await ctx.db.get(id);
      if (!q || q.deletedAt !== undefined) continue;
      questions.push({
        _id: q._id as string,
        prompt: q.prompt,
        options: q.options,
        multi: q.multi === true,
        difficulty: q.difficulty,
        tags: q.tags,
      });
    }
    const exam = attempt.examId ? await ctx.db.get(attempt.examId) : null;
    return {
      attemptId,
      title: attempt.mockTitle ?? exam?.title ?? "",
      isMock: !!attempt.mockTitle,
      settings: exam?.settings ?? {},
      questions,
    };
  },
});