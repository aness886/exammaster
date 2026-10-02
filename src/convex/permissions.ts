import { getAuthUserId } from "@convex-dev/auth/server";

/**
 * Admin permissions.
 *
 * Every admin carries a tier: "owner" (everything — users, revenue, roles),
 * "editor" (content only) or "viewer" (read-only). Existing admins have no tier
 * stored and are treated as owners, so this is backwards compatible.
 */

export type AdminTier = "owner" | "editor" | "viewer";

export function tierOf(user: { appRole?: string; adminTier?: AdminTier } | null): AdminTier | null {
  if (!user || user.appRole !== "admin") return null;
  return user.adminTier ?? "owner";
}

/** Signed-in admin, any tier. Throws otherwise. */
export async function requireAdmin(ctx: { auth: any; db: any }): Promise<AdminTier> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  const user = await ctx.db.get(userId);
  const tier = tierOf(user);
  if (!tier) throw new Error("Admin only.");
  return tier;
}

/** May create, edit and delete content (papers, questions, modules, terms). */
export async function requireEditor(ctx: { auth: any; db: any }): Promise<AdminTier> {
  const tier = await requireAdmin(ctx);
  if (tier === "viewer") throw new Error("Your admin role is read-only.");
  return tier;
}

/** May manage users, passes and other admins — owners only. */
export async function requireOwner(ctx: { auth: any; db: any }): Promise<AdminTier> {
  const tier = await requireAdmin(ctx);
  if (tier !== "owner") throw new Error("Only the owner can do this.");
  return tier;
}