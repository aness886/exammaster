import { getAuthUserId } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";

// ---------------------------------------------------------------- badges

export interface BadgeDef {
  id: string;
  emoji: string;
}

/** The badge catalogue — ids stored on users.badges. */
export const BADGES: BadgeDef[] = [
  { id: "first_exam", emoji: "🎯" },
  { id: "streak_3", emoji: "🔥" },
  { id: "streak_7", emoji: "⚡" },
  { id: "perfect_20", emoji: "🌟" },
  { id: "ten_exams", emoji: "💎" },
  { id: "night_owl", emoji: "🦉" },
];

export const listBadges = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const me = await ctx.db.get(userId);
    return me?.badges ?? [];
  },
});

/**
 * Evaluate every badge against the caller's attempts, grant any newly-earned
 * ones, and return their ids (so the UI can celebrate). Called right after a
 * submit and safe to call any time — earned badges are never removed.
 */
export const claimBadges = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const user = await ctx.db.get(userId);
    if (!user) throw new Error("User not found");

    const attempts = await ctx.db
      .query("attempts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const submitted = attempts.filter((a) => a.status === "submitted");

    const earned: string[] = [];
    if (submitted.length >= 1) earned.push("first_exam");
    if (submitted.length >= 10) earned.push("ten_exams");
    if (submitted.some((a) => (a.mark20 ?? 0) >= 20)) earned.push("perfect_20");

    // Streak: consecutive days (including today) with a submitted attempt.
    const days = new Set(
      submitted.map((a) => new Date(a.submittedAt ?? a.startedAt).toDateString()),
    );
    let streak = 0;
    const day = new Date();
    for (;;) {
      if (days.has(day.toDateString())) {
        streak += 1;
        day.setDate(day.getDate() - 1);
      } else {
        break;
      }
    }
    if (streak >= 3) earned.push("streak_3");
    if (streak >= 7) earned.push("streak_7");

    // Night owl: submitting between midnight and 5 am.
    const hour = new Date().getHours();
    if (hour < 5) earned.push("night_owl");

    const held = new Set(user.badges ?? []);
    const fresh = earned.filter((b) => !held.has(b));
    if (fresh.length > 0) {
      await ctx.db.patch(userId, { badges: [...(user.badges ?? []), ...fresh] });
    }
    return fresh;
  },
});

// ------------------------------------------------------ weekly leaderboard

/**
 * Global weekly leaderboard: best mark across all exams in the last 7 days.
 * Opt-in only; shows display name and per-exam best.
 */
export const getWeeklyLeaderboard = query({
  args: {},
  handler: async (ctx) => {
    const me = await getAuthUserId(ctx);
    if (me === null) return { rows: [], myOptIn: false, weekStart: 0 };

    const weekStart = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const attempts = await ctx.db.query("attempts").collect();
    const best = new Map<Id<"users">, { pct: number; examId: Id<"exams"> }>();
    for (const a of attempts) {
      if (a.status !== "submitted") continue;
      if ((a.submittedAt ?? 0) < weekStart) continue;
      if (typeof a.score !== "number") continue;
      // Concours runs belong to no paper, so they stay off the weekly board.
      if (!a.examId) continue;
      const prev = best.get(a.userId);
      if (prev === undefined || a.score > prev.pct) {
        best.set(a.userId, { pct: a.score, examId: a.examId });
      }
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
        const entry = best.get(userIds[i]);
        return {
          userId: userIds[i],
          name,
          pct: entry?.pct ?? 0,
          exams: 1,
          isMe: userIds[i] === me,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => b.pct - a.pct)
      .map((r, i) => ({ ...r, rank: i + 1 }));

    return {
      rows,
      myOptIn: (await ctx.db.get(me))?.leaderboardOptIn === true,
      weekStart,
    };
  },
});

// ------------------------------------------------------------------ daily nudge

/** Get/enable the in-app daily practice reminder. */
export const getDailyReminder = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return { optedIn: false };
    const me = await ctx.db.get(userId);
    return { optedIn: me?.dailyReminderOptIn === true };
  },
});

export const setDailyReminder = mutation({
  args: { optedIn: v.boolean() },
  handler: async (ctx, { optedIn }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    await ctx.db.patch(userId, { dailyReminderOptIn: optedIn });
  },
});

// ----------------------------------------------------------------- badges public

/** Whether the student wants their earned badges visible on the leaderboard. */
export const getBadgesPublic = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return false;
    return (await ctx.db.get(userId))?.badgesPublic ?? false;
  },
});

/** Toggle whether earned badges are shown publicly on the leaderboard. */
export const setBadgesPublic = mutation({
  args: { public: v.boolean() },
  handler: async (ctx, { public: publicBadge }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    await ctx.db.patch(userId, { badgesPublic: publicBadge });
  },
});

// ------------------------------------------------------ admin revenue charts

/**
 * Revenue + conversion analytics for the admin console: daily revenue for
 * the last N days, plus conversion funnel numbers.
 */
export const getRevenueAnalytics = query({
  args: { days: v.optional(v.number()) },
  handler: async (ctx, { days = 30 }) => {
    const adminId = await getAuthUserId(ctx);
    if (adminId === null) return null;
    const admin = await ctx.db.get(adminId);
    if (admin?.appRole !== "admin") return null;
    // Revenue is owner-only: editors and viewers never see the money.
    if ((admin.adminTier ?? "owner") !== "owner") return null;

    const payments = await ctx.db.query("payments").collect();
    const paid = payments.filter((p) => p.status === "paid");
    const users = await ctx.db.query("users").collect();
    const attempts = await ctx.db.query("attempts").collect();

    const dayMs = 24 * 60 * 60 * 1000;
    const start = Date.now() - days * dayMs;

    // Bucket paid payments by day.
    const byDay = new Map<string, number>();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * dayMs);
      byDay.set(d.toDateString(), 0);
    }
    for (const p of paid) {
      if (p.paidAt < start) continue;
      const key = new Date(p.paidAt).toDateString();
      byDay.set(key, (byDay.get(key) ?? 0) + p.amountPaid);
    }
    const daily = [...byDay.entries()].map(([date, amount]) => ({
      date,
      amount,
      label: new Date(date).toLocaleDateString("en", { day: "numeric", month: "short" }),
    }));

    // Conversion: students who ever paid vs signed-up students.
    const students = users.filter((u) => u.appRole !== "admin");
    const payers = new Set(paid.map((p) => p.userId));
    const submitted = attempts.filter((a) => a.status === "submitted");

    return {
      daily,
      totalRevenue: paid.reduce((s, p) => s + p.amountPaid, 0),
      paymentCount: paid.length,
      avgTicket: paid.length ? Math.round(paid.reduce((s, p) => s + p.amountPaid, 0) / paid.length) : 0,
      signups: students.length,
      payers: payers.size,
      conversionPct: students.length ? Math.round((payers.size / students.length) * 100) : 0,
      activeAttempts7d: submitted.filter((a) => (a.submittedAt ?? 0) > Date.now() - 7 * dayMs).length,
    };
  },
});
