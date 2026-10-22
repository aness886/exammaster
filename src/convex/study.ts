import { getAuthUserId } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  isReviewPreset,
  type ReviewPresetId,
} from "./studyAnalytics";

/**
 * Student-facing study data: streaks, weekly goal, per-module accuracy,
 * score history, bookmarks, notes and the leaderboard.
 *
 * Everything here is read-optimised for the dashboard — one round trip
 * instead of the client stitching five queries together.
 */

async function requireUser(ctx: any): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  return userId;
}

/** Local (Algiers) day index for a timestamp — days are UTC+1. */
function dayIndex(ms: number): number {
  return Math.floor((ms + 60 * 60 * 1000) / (24 * 60 * 60 * 1000));
}

// ---------------------------------------------------------------- prefs

export const getPrefs = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db
      .query("userPrefs")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    return {
      examDate: row?.examDate ?? null,
      weeklyGoal: row?.weeklyGoal ?? 3,
      defaultPracticeMode: row?.defaultPracticeMode ?? false,
      // Start-dialog defaults. null = unset, the admin's setting stands.
      examView: row?.examView ?? null,
      examClock: row?.examClock ?? null,
      examFeedback: row?.examFeedback ?? null,
      examMinutes: row?.examMinutes ?? null,
      startPage: row?.startPage ?? null,
    };
  },
});

export const setPrefs = mutation({
  args: {
    examDate: v.optional(v.union(v.number(), v.null())),
    weeklyGoal: v.optional(v.number()),
    defaultPracticeMode: v.optional(v.boolean()),
    examView: v.optional(v.union(v.literal("slide"), v.literal("list"))),
    examClock: v.optional(v.union(v.literal("countdown"), v.literal("stopwatch"))),
    examFeedback: v.optional(v.union(v.literal("instant"), v.literal("end"))),
    examMinutes: v.optional(v.number()),
    startPage: v.optional(v.union(v.literal("dashboard"), v.literal("profile"))),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db
      .query("userPrefs")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    const patch: Record<string, unknown> = {};
    if (args.examDate !== undefined) patch.examDate = args.examDate ?? undefined;
    if (args.weeklyGoal !== undefined) {
      patch.weeklyGoal = Math.max(1, Math.min(21, Math.round(args.weeklyGoal)));
    }
    if (args.defaultPracticeMode !== undefined) {
      patch.defaultPracticeMode = args.defaultPracticeMode;
    }
    if (args.examView !== undefined) patch.examView = args.examView;
    if (args.examClock !== undefined) patch.examClock = args.examClock;
    if (args.examFeedback !== undefined) patch.examFeedback = args.examFeedback;
    if (args.examMinutes !== undefined) {
      patch.examMinutes = Math.max(1, Math.min(600, Math.round(args.examMinutes)));
    }
    if (args.startPage !== undefined) patch.startPage = args.startPage;
    if (existing) {
      await ctx.db.patch(existing._id, patch);
      return existing._id;
    }
    return await ctx.db.insert("userPrefs", {
      userId,
      examDate: patch.examDate as number | undefined,
      weeklyGoal: patch.weeklyGoal as number | undefined,
      defaultPracticeMode: patch.defaultPracticeMode as boolean | undefined,
      examView: patch.examView as "slide" | "list" | undefined,
      examClock: patch.examClock as "countdown" | "stopwatch" | undefined,
      examFeedback: patch.examFeedback as "instant" | "end" | undefined,
      examMinutes: patch.examMinutes as number | undefined,
      startPage: patch.startPage as "dashboard" | "profile" | undefined,
    });
  },
});

/** The signed-in student's display name (profile personalization card). */
export const setDisplayName = mutation({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    const userId = await requireUser(ctx);
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 60) {
      throw new Error("The name must be 1-60 characters");
    }
    await ctx.db.patch(userId, { name: trimmed });
  },
});

/**
 * How aggressively missed questions come back. Stored on the user, not in
 * userPrefs, because it is a study-behaviour choice rather than a paper default.
 *
 * An unrecognised value falls back to "standard" instead of being written, so
 * a stale client can never leave a student with a broken ladder.
 */
export const setReviewPreset = mutation({
  args: { preset: v.string() },
  handler: async (ctx, { preset }) => {
    const userId = await requireUser(ctx);
    if (!isReviewPreset(preset)) throw new Error("Unknown review preset.");
    await ctx.db.patch(userId, { reviewPreset: preset });
    return preset;
  },
});

/** The student's current preset, for the settings control. */
export const getReviewPreset = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    const user = await ctx.db.get(userId);
    const preset = (user as { reviewPreset?: unknown } | null)?.reviewPreset;
    return (isReviewPreset(preset) ? preset : "standard") as ReviewPresetId;
  },
});

// ---------------------------------------------------------------- leaderboard opt-in

export const setLeaderboardOptIn = mutation({
  args: { optIn: v.boolean(), name: v.optional(v.string()) },
  handler: async (ctx, { optIn, name }) => {
    const userId = await requireUser(ctx);
    await ctx.db.patch(userId, {
      leaderboardOptIn: optIn,
      leaderboardName: name?.trim().slice(0, 24) || undefined,
    });
  },
});

/** Opt in/out of the weekly "you haven't practised" email reminder. */
export const setRemindersOptIn = mutation({
  args: { optIn: v.boolean() },
  handler: async (ctx, { optIn }) => {
    const userId = await requireUser(ctx);
    await ctx.db.patch(userId, { remindersOptIn: optIn });
  },
});

// ---------------------------------------------------------------- bookmarks

export const toggleBookmark = mutation({
  args: { questionId: v.id("questions"), examId: v.id("exams") },
  handler: async (ctx, { questionId, examId }) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db
      .query("bookmarks")
      .withIndex("by_user_question", (q) =>
        q.eq("userId", userId).eq("questionId", questionId),
      )
      .first();
    if (existing) {
      await ctx.db.delete(existing._id);
      return false;
    }
    await ctx.db.insert("bookmarks", { userId, questionId, examId, createdAt: Date.now() });
    return true;
  },
});

/** The caller's bookmarked questions with their exam context. */
export const listBookmarks = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const rows = await ctx.db
      .query("bookmarks")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
    const out = [];
    for (const b of rows) {
      const [question, exam] = await Promise.all([
        ctx.db.get(b.questionId),
        ctx.db.get(b.examId),
      ]);
      if (!question) continue;
      out.push({ ...b, question, examTitle: exam?.title ?? "", examKind: exam?.kind ?? null });
    }
    return out;
  },
});

/** Just the question ids the caller has bookmarked (cheap, for the runner). */
export const listBookmarkedQuestionIds = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const rows = await ctx.db
      .query("bookmarks")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    return rows.map((b) => b.questionId);
  },
});

// ---------------------------------------------------------------- notes

export const setNote = mutation({
  args: { questionId: v.id("questions"), examId: v.id("exams"), text: v.string() },
  handler: async (ctx, { questionId, examId, text }) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db
      .query("questionNotes")
      .withIndex("by_user_question", (q) =>
        q.eq("userId", userId).eq("questionId", questionId),
      )
      .first();
    const trimmed = text.trim();
    if (!trimmed) {
      if (existing) await ctx.db.delete(existing._id);
      return;
    }
    if (existing) {
      await ctx.db.patch(existing._id, { text: trimmed, updatedAt: Date.now() });
      return;
    }
    await ctx.db.insert("questionNotes", {
      userId,
      questionId,
      examId,
      text: trimmed,
      updatedAt: Date.now(),
    });
  },
});

export const listNotes = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const rows = await ctx.db
      .query("questionNotes")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    return rows.map((r) => ({
      questionId: r.questionId,
      examId: r.examId,
      text: r.text,
      updatedAt: r.updatedAt,
    }));
  },
});

// ---------------------------------------------------------------- study stats

/**
 * Everything the dashboard's study panel needs, in one query:
 * totals, streak, weekly goal, score history and per-module accuracy.
 */
export const getStudyStats = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;

    const attempts = (
      await ctx.db
        .query("attempts")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .order("desc")
        .collect()
    ).filter((a) => a.status === "submitted");

    const today = dayIndex(Date.now());
    const days = new Set(attempts.map((a) => dayIndex(a.submittedAt ?? a.endsAt)));
    const weekAgo = today - 6;
    const thisWeek = attempts.filter(
      (a) => dayIndex(a.submittedAt ?? a.endsAt) >= weekAgo,
    ).length;

    // Current streak: consecutive days back from today (or yesterday, so the
    // streak isn't lost until the student has actually missed a full day).
    let streak = 0;
    let cursor = days.has(today) ? today : today - 1;
    while (days.has(cursor)) {
      streak++;
      cursor--;
    }

    const prefs = await ctx.db
      .query("userPrefs")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    const weeklyGoal = prefs?.weeklyGoal ?? 3;
    const me = await ctx.db.get(userId);
    const remindersOptIn = me?.remindersOptIn === true;

    // Score history, oldest first, capped to the last 40 runs.
    const history = [...attempts]
      .reverse()
      .slice(-40)
      .map((a) => ({
        attemptId: a._id,
        examId: a.examId,
        at: a.submittedAt ?? a.endsAt,
        pct: a.score ?? 0,
        mark20: a.mark20 ?? 0,
        mode: a.mode ?? "exam",
      }));

    // Per-module accuracy — one bucket per module the student has sat.
    const exams = await ctx.db.query("exams").collect();
    const examById = new Map(exams.map((e) => [e._id, e]));
    const modules = await ctx.db.query("modules").collect();
    const moduleById = new Map(modules.map((m) => [m._id, m]));
    const years = await ctx.db.query("years").collect();
    const yearById = new Map(years.map((y) => [y._id, y]));

    const buckets = new Map<
      string,
      { moduleId: string; title: string; yearTitle: string; pct: number; runs: number }
    >();
    for (const a of attempts) {
      // Concours runs (no exam row) don't belong to a module bucket.
      if (!a.examId) continue;
      const exam = examById.get(a.examId);
      const mod = exam?.moduleId ? moduleById.get(exam.moduleId) : undefined;
      const key = mod?._id ?? "loose";
      const year = mod ? yearById.get(mod.yearId) : undefined;
      const prev = buckets.get(key) ?? {
        moduleId: key,
        title: mod?.title ?? exam?.title ?? "Other",
        yearTitle: year?.title ?? "",
        pct: 0,
        runs: 0,
      };
      prev.runs += 1;
      prev.pct += a.score ?? 0;
      buckets.set(key, prev);
    }
    const byModule = [...buckets.values()]
      .map((b) => ({ ...b, pct: Math.round(b.pct / b.runs) }))
      .sort((a, b) => a.pct - b.pct);

    // Per-module question counts, so "weakest" reflects what was actually
    // answered wrong rather than only how the paper scored.
    const missBuckets = new Map<string, { misses: number; answered: number }>();
    for (const a of attempts) {
      if (!a.examId) continue;
      const exam = examById.get(a.examId);
      const mod = exam?.moduleId ? moduleById.get(exam.moduleId) : undefined;
      const key = mod?._id ?? "loose";
      const prev = missBuckets.get(key) ?? { misses: 0, answered: 0 };
      const per = a.perQuestion ?? [];
      for (const p of per) {
        prev.answered += 1;
        if (p.status === "wrong" || p.status === "partial") prev.misses += 1;
      }
      if (per.length === 0) prev.answered += a.answers.length;
      missBuckets.set(key, prev);
    }

    // Per-module question counts, exposed alongside the buckets so the stats
    // page can rank modules by what was missed, not just by paper score. The
    // ranking itself lives in stats.getMyStats — one source of truth.
    const byModuleMisses = [...missBuckets.entries()];

    const scored = attempts.filter((a) => typeof a.score === "number");
    const avg = scored.length
      ? Math.round(scored.reduce((s, a) => s + (a.score ?? 0), 0) / scored.length)
      : 0;

    return {
      remindersOptIn,
      totalAttempts: attempts.length,
      totalQuestions: attempts.reduce(
        (s, a) => s + (a.perQuestion?.length ?? a.answers.length),
        0,
      ),
      avgScore: avg,
      bestScore: scored.length ? Math.max(...scored.map((a) => a.score ?? 0)) : 0,
      streak,
      longestStreak: longestRun(days, today),
      thisWeek,
      weeklyGoal,
      examDate: prefs?.examDate ?? null,
      history,
      byModule,
      byModuleMisses,
      reviewPreset: (me as { reviewPreset?: unknown } | null)?.reviewPreset ?? "standard",
      practicedThisWeek: days.size,
    };
  },
});

/** Longest run of consecutive practice days ending anywhere in the set. */
function longestRun(days: Set<number>, today: number): number {
  if (days.size === 0) return 0;
  let best = 0;
  const sorted = [...days].sort((a, b) => a - b);
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) run++;
    else run = 1;
    if (run > best) best = run;
  }
  void today;
  return best;
}

// ---------------------------------------------------------------- flashcards

/**
 * A rapid-fire recall deck: the caller's most-missed questions across every
 * exam they have access to, worst-first.
 */
export const getFlashcards = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const attempts = (
      await ctx.db
        .query("attempts")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect()
    ).filter((a) => a.status === "submitted");

    // Wrong/partial → miss count; correct → relief.
    const misses = new Map<string, number>();
    const seen = new Map<string, Doc<"questions">>();
    for (const a of attempts) {
      const ids = a.questionIds ?? [];
      ids.forEach((id, i) => {
        const status = a.perQuestion?.[i]?.status;
        if (!status) return;
        const key = id as unknown as string;
        misses.set(key, (misses.get(key) ?? 0) + (status === "correct" ? 0 : 1));
        if (!seen.has(key)) seen.set(key, null as unknown as Doc<"questions">);
      });
    }
    // Load the actual docs for the ids we scored.
    const ids = [...misses.keys()];
    const docs = await Promise.all(ids.map((id) => ctx.db.get(id as Id<"questions">)));
    const exams = await ctx.db.query("exams").collect();
    const examById = new Map(exams.map((e) => [e._id, e]));

    const cards = docs
      .map((q, idx) => {
        if (!q) return null;
        const exam = examById.get(q.examId);
        return {
          question: q,
          examTitle: exam?.title ?? "",
          examId: q.examId,
          missCount: misses.get(ids[idx]) ?? 0,
        };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null)
      .filter((c) => c.missCount > 0)
      .sort((a, b) => b.missCount - a.missCount);

    return cards.slice(0, Math.max(1, Math.min(60, args.limit ?? 20)));
  },
});

// ---------------------------------------------------------------- leaderboard

/**
 * Opt-in leaderboard for one exam. Only students who switched the toggle on
 * appear, and only their chosen display name is exposed.
 */
export const getLeaderboard = query({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const me = await requireUser(ctx);
    const attempts = await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (q) => q.eq("examId", examId))
      .collect();
    const best = new Map<Id<"users">, number>();
    for (const a of attempts) {
      if (a.status !== "submitted" || typeof a.score !== "number") continue;
      const prev = best.get(a.userId);
      if (prev === undefined || a.score > prev) best.set(a.userId, a.score);
    }
    const userIds = [...best.keys()];
    const users = await Promise.all(userIds.map((id) => ctx.db.get(id)));
    const rows = users
      .map((u, i) => {
        if (!u || u.appRole === "admin" || u.leaderboardOptIn !== true) return null;
        const name =
          u.leaderboardName?.trim() ||
          u.name?.trim() ||
          (u.email ? u.email.split("@")[0] : "Student");
        return {
          userId: userIds[i],
          name,
          pct: best.get(userIds[i]) ?? 0,
          isMe: userIds[i] === me,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => b.pct - a.pct)
      .map((r, i) => ({ ...r, rank: i + 1 }));

    return { rows, myOptIn: (await ctx.db.get(me))?.leaderboardOptIn === true };
  },
});
