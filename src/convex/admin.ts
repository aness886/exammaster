import { getAuthUserId } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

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
        (u) => u.appRole !== "admin" && typeof u.accessUntil === "number" && u.accessUntil > now,
      ).length,
      attemptCount: attempts.filter((a) => a.status === "submitted").length,
      revenueCents: paid.reduce((s, p) => s + p.amountPaid, 0),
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
    return users.map((u) => ({
      _id: u._id,
      email: u.email ?? "(no email)",
      name: u.name,
      appRole: u.appRole ?? "student",
      accessUntil: u.accessUntil ?? null,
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

/** Manually grant or extend a student's semester pass (admin only). */
export const grantPass = mutation({
  args: { userId: v.id("users"), days: v.number() },
  handler: async (ctx, { userId, days }) => {
    const adminId = await getAuthUserId(ctx);
    if (adminId === null) throw new Error("Not signed in");
    const admin = await ctx.db.get(adminId);
    if (admin?.appRole !== "admin") throw new Error("Admin only.");
    const target = await ctx.db.get(userId);
    if (!target) throw new Error("User not found");
    const base = Math.max(Date.now(), target.accessUntil ?? 0);
    await ctx.db.patch(userId, { accessUntil: base + days * 24 * 60 * 60 * 1000 });
  },
});
