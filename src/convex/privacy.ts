// Privacy tools: tell the student how they are signed in, export everything
// they produced, and let them wipe their account rows for good.

import { getAuthUserId, modifyAccountCredentials, retrieveAccount } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * Who is signed in, and how. Passwords do not exist here — sign-in is by
 * one-time email code, Google, or a guest session.
 */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get(userId);
    if (!user) return null;
    const accounts = await ctx.db
      .query("authAccounts")
      .filter((q) => q.eq(q.field("userId"), userId))
      .collect();
    return {
      name: user.name ?? null,
      email: user.email ?? null,
      provider: user.isAnonymous
        ? "guest"
        : accounts.some((a) => a.provider.toLowerCase().includes("google"))
          ? "google"
          : "email",
    };
  },
});

/** Change the signed-in student's password. Verifies the current password
 * before updating, then returns true on success. */
export const changePassword = mutation({
  args: { currentPassword: v.string(), newPassword: v.string() },
  handler: async (ctx, { currentPassword, newPassword }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Unauth");
    const user = await ctx.db.get(userId);
    if (!user?.email) throw new Error("No email");

    const retrieved = await retrieveAccount(ctx as any, {
      provider: "password",
      account: { id: user.email, secret: currentPassword },
    });
    if (retrieved === null) throw new Error("Invalid password");

    await modifyAccountCredentials(ctx as any, {
      provider: "password",
      account: { id: user.email, secret: newPassword },
    });
    return true;
  },
});

/**
 * Export the signed-in student's own data as a JSON-ready object. The
 * server-only answer key (mockKeys) is stripped from attempts.
 */
export const exportMyData = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get(userId);
    if (!user) return null;

    const [prefs, attempts, bookmarks, notes, reviews, reports, payments] =
      await Promise.all([
        ctx.db
          .query("userPrefs")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .first(),
        ctx.db
          .query("attempts")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .collect(),
        ctx.db
          .query("bookmarks")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .collect(),
        ctx.db
          .query("questionNotes")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .collect(),
        ctx.db
          .query("reviewStates")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .collect(),
        ctx.db
          .query("questionReports")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .collect(),
        ctx.db
          .query("payments")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .collect(),
      ]);

    const exams = new Map<string, string>();
    for (const attempt of attempts) {
      if (!attempt.examId || exams.has(attempt.examId)) continue;
      exams.set(attempt.examId, (await ctx.db.get(attempt.examId))?.title ?? "");
    }
    const attemptExport = attempts.map((attempt) => {
      const { mockKeys, ...rest } = attempt;
      return { ...rest, examTitle: exams.get(attempt.examId ?? "") ?? "" };
    });

    return {
      exportedAt: new Date().toISOString(),
      user: {
        name: user.name ?? null,
        email: user.email ?? null,
        isAnonymous: user.isAnonymous ?? false,
        appRole: user.appRole ?? null,
        accessUntil: user.accessUntil ?? null,
        passes: user.passes ?? [],
        leaderboardName: user.leaderboardName ?? null,
        leaderboardOptIn: user.leaderboardOptIn ?? null,
        remindersOptIn: user.remindersOptIn ?? null,
        dailyReminderOptIn: user.dailyReminderOptIn ?? null,
        reviewPreset: user.reviewPreset ?? null,
        badges: user.badges ?? [],
      },
      prefs,
      attempts: attemptExport,
      bookmarks,
      questionNotes: notes,
      reviewStates: reviews,
      questionReports: reports,
      payments,
    };
  },
});

/**
 * Delete every row tied to the signed-in user, including their user row.
 * Auth account rows are also removed; Convex Auth's createOrUpdateUser hook
 * recreates a fresh empty user if the same identity signs in again.
 */
export const deleteMyAccount = mutation({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return false;

    for (const row of await ctx.db
      .query("userPrefs")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()) {
      await ctx.db.delete(row._id);
    }
    for (const row of await ctx.db
      .query("attempts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()) {
      await ctx.db.delete(row._id);
    }
    for (const row of await ctx.db
      .query("bookmarks")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()) {
      await ctx.db.delete(row._id);
    }
    for (const row of await ctx.db
      .query("questionNotes")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()) {
      await ctx.db.delete(row._id);
    }
    for (const row of await ctx.db
      .query("reviewStates")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()) {
      await ctx.db.delete(row._id);
    }
    for (const row of await ctx.db
      .query("questionReports")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()) {
      await ctx.db.delete(row._id);
    }
    for (const row of await ctx.db
      .query("payments")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()) {
      await ctx.db.delete(row._id);
    }
    for (const row of await ctx.db
      .query("authSessions")
      .filter((q) => q.eq(q.field("userId"), userId))
      .collect()) {
      await ctx.db.delete(row._id);
    }
    for (const row of await ctx.db
      .query("authAccounts")
      .filter((q) => q.eq(q.field("userId"), userId))
      .collect()) {
      await ctx.db.delete(row._id);
    }
    if ((await ctx.db.get(userId)) !== null) await ctx.db.delete(userId);
    return true;
  },
});
