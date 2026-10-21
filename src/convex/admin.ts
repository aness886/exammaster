import { getAuthUserId } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { activePasses, hasAnyPass, withYearPass } from "./access";

/** Does any admin account exist yet? Used to show the one-time claim button. */
export const adminExists = query({
  args: {},
  handler: async (ctx) => {
    const admin = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("appRole"), "admin"))
      .first();
    return admin !== null;
  },
});

/** Whole-site overview for the admin console. */
export const getOverview = query({
  args: {},
  handler: async (ctx) => {
    const adminId = await getAuthUserId(ctx);
    if (adminId === null) return null;
    const admin = await ctx.db.get(adminId);
    if (admin?.appRole !== "admin") return null;

    const now = Date.now();
    const users = await ctx.db.query("users").collect();
    const payments = await ctx.db.query("payments").collect();
    const exams = await ctx.db.query("exams").collect();
    const attempts = await ctx.db.query("attempts").collect();

    const paid = payments.filter((p) => p.status === "paid");
    return {
      examCount: exams.length,
      publishedCount: exams.filter((e) => e.published !== false).length,
      studentCount: users.filter((u) => u.appRole !== "admin").length,
      activePasses: users.filter(
        (u) => u.appRole !== "admin" && hasAnyPass(u, now),
      ).length,
      attemptCount: attempts.filter((a) => a.status === "submitted").length,
      revenueDzd: paid.reduce((s, p) => s + p.amountPaid, 0),
      paymentCount: paid.length,
    };
  },
});

/** List all users with access state (admin only). */
export const listUsers = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const me = await ctx.db.get(userId);
    if (me?.appRole !== "admin") return null;
    const users = await ctx.db.query("users").collect();
    const yearTitles = new Map<string, string>();
    for (const y of await ctx.db.query("years").collect()) yearTitles.set(y._id, y.title);
    return users.map((u) => ({
      _id: u._id,
      email: u.email ?? "(no email)",
      name: u.name,
      appRole: u.appRole ?? "student",
      accessUntil: u.accessUntil ?? null,
      // Which years this student holds, for the console's pass column.
      passes: activePasses(u).map((p) => ({
        yearId: p.yearId,
        yearTitle: yearTitles.get(p.yearId) ?? "",
        accessUntil: p.accessUntil,
      })),
    }));
  },
});

/**
 * Bootstrap the very first admin. The first account to call this becomes the
 * admin; every later call is rejected unless made by an existing admin.
 */
export const claimAdmin = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    const me = await ctx.db.get(userId);
    if (!me) throw new Error("User not found");
    if (me.appRole === "admin") return; // already admin

    const existingAdmin = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("appRole"), "admin"))
      .first();
    if (existingAdmin) throw new Error("An admin already exists.");
    await ctx.db.patch(userId, { appRole: "admin" });
  },
});

/**
 * Manually grant or extend a student's pass (admin only).
 * With `yearId` the grant covers that year only, exactly like a purchase; with
 * no year it stays the old all-years comp.
 */
export const grantPass = mutation({
  args: {
    userId: v.id("users"),
    days: v.number(),
    yearId: v.optional(v.id("years")),
  },
  handler: async (ctx, { userId, days, yearId }) => {
    const adminId = await getAuthUserId(ctx);
    if (adminId === null) throw new Error("Not signed in");
    const admin = await ctx.db.get(adminId);
    if (admin?.appRole !== "admin") throw new Error("Admin only.");
    // Money and access: owners only.
    if ((admin.adminTier ?? "owner") !== "owner") {
      throw new Error("Only the owner can grant passes.");
    }
    const target = await ctx.db.get(userId);
    if (!target) throw new Error("User not found");
    const now = Date.now();
    const until = now + days * 24 * 60 * 60 * 1000;
    if (yearId) {
      await ctx.db.patch(userId, {
        passes: withYearPass(target.passes, yearId, until, now),
      });
      return;
    }
    const base = Math.max(now, target.accessUntil ?? 0);
    await ctx.db.patch(userId, { accessUntil: base + days * 24 * 60 * 60 * 1000 });
  },
});

/**
 * Per-student progress for the admin console: attempts, average score, last
 * activity and whether they ever failed. Sorted so the ones who need help
 * (active pass, no attempts) float to the top.
 */
export const listStudentProgress = query({
  args: {},
  handler: async (ctx) => {
    const adminId = await getAuthUserId(ctx);
    if (adminId === null) return null;
    const admin = await ctx.db.get(adminId);
    if (admin?.appRole !== "admin") return null;

    const now = Date.now();
    const users = await ctx.db.query("users").collect();
    const attempts = await ctx.db
      .query("attempts")
      .filter((q) => q.eq(q.field("status"), "submitted"))
      .collect();
    const exams = await ctx.db.query("exams").collect();
    const examById = new Map(exams.map((e) => [e._id, e]));
    const passMarkFor = (examId: Id<"exams">) =>
      examById.get(examId)?.settings?.passMark ?? 10;
    const yearTitle = new Map(
      (await ctx.db.query("years").collect()).map((y) => [y._id as string, y.title]),
    );

    return users
      .filter((u) => u.appRole !== "admin")
      .map((u) => {
        const mine = attempts.filter((a) => a.userId === u._id);
        const scored = mine.filter((a) => typeof a.score === "number");
        const avg = scored.length
          ? Math.round(scored.reduce((s, a) => s + (a.score ?? 0), 0) / scored.length)
          : 0;
        const failures = mine.filter(
          (a) =>
            typeof a.score === "number" &&
            a.examId !== undefined &&
            (a.mark20 ?? 0) < passMarkFor(a.examId),
        ).length;
        const lastAt = mine.length
          ? Math.max(...mine.map((a) => a.submittedAt ?? a.endsAt))
          : 0;
        return {
          _id: u._id,
          email: u.email ?? "(no email)",
          name: u.name,
          hasPass: hasAnyPass(u, now),
          accessUntil: u.accessUntil ?? null,
          // Which years they hold — the console grants and revokes per year.
          passes: activePasses(u, now).map((p) => ({
            yearId: p.yearId,
            yearTitle: yearTitle.get(p.yearId as string) ?? "",
            accessUntil: p.accessUntil,
          })),
          // Guests signed in without an account: no email, never emailed.
          isGuest: u.isAnonymous === true || !u.email,
          attempts: mine.length,
          avgScore: avg,
          failures,
          lastAt: lastAt || null,
        };
      })
      .sort((a, b) => {
        // Never-attempted students with a pass are the biggest opportunity.
        if (a.attempts === 0 && b.attempts !== 0) return -1;
        if (b.attempts === 0 && a.attempts !== 0) return 1;
        return b.lastAt! - a.lastAt!;
      });
  },
});

/**
 * Permanently remove a student or guest account (owner only).
 *
 * Deletes everything tied to the account: attempts, bookmarks, notes, review
 * schedules, question reports and their settings. Payment rows are kept — they
 * are the revenue record and must survive an account removal. Admins can only
 * be demoted, never deleted, so the console can never lose its last owner.
 */
export const removeUser = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const adminId = await getAuthUserId(ctx);
    if (adminId === null) throw new Error("Not signed in");
    const admin = await ctx.db.get(adminId);
    if (admin?.appRole !== "admin") throw new Error("Admin only.");
    if ((admin.adminTier ?? "owner") !== "owner") {
      throw new Error("Only the owner can remove accounts.");
    }
    if (userId === adminId) throw new Error("You can't remove your own account.");
    const target = await ctx.db.get(userId);
    if (!target) throw new Error("User not found");
    if (target.appRole === "admin") {
      throw new Error("Demote this admin to a student before removing them.");
    }

    const byUser = <T extends { userId: Id<"users"> }>(rows: T[]) =>
      rows.filter((r) => r.userId === userId);

    for (const row of byUser(await ctx.db.query("attempts").collect())) {
      await ctx.db.delete(row._id);
    }
    for (const row of byUser(await ctx.db.query("bookmarks").collect())) {
      await ctx.db.delete(row._id);
    }
    for (const row of byUser(await ctx.db.query("questionNotes").collect())) {
      await ctx.db.delete(row._id);
    }
    for (const row of byUser(await ctx.db.query("reviewStates").collect())) {
      await ctx.db.delete(row._id);
    }
    for (const row of byUser(await ctx.db.query("questionReports").collect())) {
      await ctx.db.delete(row._id);
    }
    for (const row of byUser(await ctx.db.query("userPrefs").collect())) {
      await ctx.db.delete(row._id);
    }
    await ctx.db.delete(userId);
    return { deleted: true as const, email: target.email ?? null };
  },
});

/** Promote or demote another account (admin only). */
export const setAdminRole = mutation({
  args: { userId: v.id("users"), isAdmin: v.boolean() },
  handler: async (ctx, { userId, isAdmin }) => {
    const adminId = await getAuthUserId(ctx);
    if (adminId === null) throw new Error("Not signed in");
    const admin = await ctx.db.get(adminId);
    if (admin?.appRole !== "admin") throw new Error("Admin only.");
    // Only an owner may hand out or take away admin access.
    if ((admin.adminTier ?? "owner") !== "owner") {
      throw new Error("Only the owner can change admin access.");
    }
    if (userId === adminId && !isAdmin) throw new Error("You cannot remove your own admin access.");
    const target = await ctx.db.get(userId);
    if (!target) throw new Error("User not found");
    await ctx.db.patch(userId, {
      appRole: isAdmin ? "admin" : "student",
      adminTier: isAdmin ? (target.adminTier ?? "owner") : undefined,
    });
  },
});

/**
 * Change what an admin is allowed to do. Owner = everything, editor = content
 * only, viewer = read-only.
 */
export const setAdminTier = mutation({
  args: {
    userId: v.id("users"),
    tier: v.union(v.literal("owner"), v.literal("editor"), v.literal("viewer")),
  },
  handler: async (ctx, { userId, tier }) => {
    const adminId = await getAuthUserId(ctx);
    if (adminId === null) throw new Error("Not signed in");
    const admin = await ctx.db.get(adminId);
    if (admin?.appRole !== "admin") throw new Error("Admin only.");
    if ((admin.adminTier ?? "owner") !== "owner") {
      throw new Error("Only the owner can change roles.");
    }
    const target = await ctx.db.get(userId);
    if (!target) throw new Error("User not found");
    if (target.appRole !== "admin") throw new Error("That account is not an admin.");
    // Never leave the team without an owner.
    if ((target.adminTier ?? "owner") === "owner" && tier !== "owner") {
      const admins = (await ctx.db.query("users").collect()) as Doc<"users">[];
      const owners = admins.filter(
        (u) => u.appRole === "admin" && (u.adminTier ?? "owner") === "owner",
      );
      if (owners.length <= 1) throw new Error("Keep at least one owner.");
    }
    await ctx.db.patch(userId, { adminTier: tier });
  },
});

/** Every account that currently holds admin, so the admin page can list them. */
export const listAdmins = query({
  args: {},
  handler: async (ctx) => {
    const adminId = await getAuthUserId(ctx);
    if (adminId === null) return null;
    const admin = await ctx.db.get(adminId);
    if (admin?.appRole !== "admin") return null;
    const users = await ctx.db.query("users").collect();
    return users
      .filter((u) => u.appRole === "admin")
      .map((u) => ({
        _id: u._id,
        email: u.email ?? "(no email)",
        name: u.name,
        tier: (u.adminTier ?? "owner") as "owner" | "editor" | "viewer",
      }));
  },
});

/**
 * Pass prices for every future checkout (single + bulk tiers). Strict on
 * purpose: whole DZD amounts, tiers ordered best-first, bulk cheaper than
 * the single price.
 */
export const updatePricing = mutation({
  args: {
    yearPrice: v.number(),
    tiers: v.array(v.object({ minSeats: v.number(), unit: v.number() })),
  },
  handler: async (ctx, args) => {
    const adminId = await getAuthUserId(ctx);
    if (adminId === null) throw new Error("Not signed in");
    const me = await ctx.db.get(adminId);
    if (me?.appRole !== "admin") throw new Error("Admin only.");

    const yearPrice = Math.round(args.yearPrice);
    if (!Number.isFinite(yearPrice) || yearPrice <= 0) {
      throw new Error("The single pass price must be a positive whole number.");
    }
    const tiers = args.tiers
      .map((t) => ({ minSeats: Math.round(t.minSeats), unit: Math.round(t.unit) }))
      .sort((a, b) => b.minSeats - a.minSeats);
    if (
      tiers.some(
        (t) =>
          !Number.isFinite(t.minSeats) ||
          !Number.isFinite(t.unit) ||
          t.minSeats < 2 ||
          t.unit <= 0,
      )
    ) {
      throw new Error("Group tiers need at least 2 seats and a positive whole price.");
    }
    if (tiers.some((t, i) => i > 0 && t.minSeats === tiers[i - 1].minSeats)) {
      throw new Error("Group tiers must have distinct seat minimums.");
    }
    if (tiers.length > 0 && tiers[0].unit >= yearPrice) {
      throw new Error("Bulk prices must be cheaper than the single pass.");
    }

    const existing = await ctx.db.query("pricing").first();
    if (existing) {
      await ctx.db.replace(existing._id, { yearPrice, tiers });
    } else {
      await ctx.db.insert("pricing", { yearPrice, tiers });
    }
  },
});
