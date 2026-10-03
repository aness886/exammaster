/**
 * The rule for what happens when a known account row points at a user
 * document that no longer exists.
 *
 * Convex Auth's default `createOrUpdateUser` reads `userId` off the account
 * row and patches that document. When the document is gone the patch throws
 * ("either the user has been deleted but their account has not") and sign-in
 * fails outright — for every provider, Google and email OTP alike. The browser
 * silently lands back on /auth, which is the loop reported after admin
 * account removal.
 *
 * The fix is to treat a missing document as "no existing user" and insert a
 * fresh one; Convex Auth then repoints the account row at it, healing the
 * dangling link as a side effect.
 *
 * Extracted as a pure function so it can be unit tested without a Convex
 * runtime — this is the exact bug that could not be caught by reading code.
 */

/** Just enough of a user document to decide whether it still exists. */
export type MaybeUser = { _id: string } | null | undefined;

export type UserUpsertPlan =
  /** The surviving document is reused and updated in place. */
  | { action: "patch"; userId: string; fields: Record<string, unknown> }
  /** No usable document — a new user is created (this heals a dangling link). */
  | { action: "create"; fields: Record<string, unknown> };

export function planUserUpsert(args: {
  /** `ctx.db.get(existingUserId)` — null/undefined when the document is gone. */
  existingUser: MaybeUser;
  /** `userId` recorded on the auth account row, for diagnostics. */
  danglingUserId: string | null;
  /** Users matching the profile's verified email, for account linking. */
  emailMatches: { _id: string }[];
  profile: Record<string, unknown> & {
    email?: string;
    phone?: string;
    emailVerified?: boolean;
    phoneVerified?: boolean;
  };
  emailVerified: boolean;
  now?: number;
}): UserUpsertPlan {
  const { existingUser, emailMatches, profile, emailVerified } = args;
  const now = args.now ?? Date.now();

  let userId = existingUser?._id ?? null;

  // Same email-verified account linking Convex Auth does by default, so
  // signing in with a second provider still lands on the same user.
  const email = typeof profile.email === "string" ? profile.email : null;
  if (userId === null && email !== null && emailVerified && emailMatches.length === 1) {
    userId = emailMatches[0]._id;
  }

  // Only fields the `users` table declares, and only ones actually present.
  // Patching must never clear `passes` or `accessUntil`, which is why absent
  // profile values are omitted rather than written as undefined.
  const fields: Record<string, unknown> = {};
  if (typeof profile.name === "string") fields.name = profile.name;
  if (typeof profile.image === "string") fields.image = profile.image;
  if (email !== null) fields.email = email;
  if (typeof profile.phone === "string") fields.phone = profile.phone;
  if (emailVerified) fields.emailVerificationTime = now;
  if (profile.phoneVerified) fields.phoneVerificationTime = now;

  if (userId !== null) return { action: "patch", userId, fields };
  return { action: "create", fields };
}

/**
 * Whether the email should be treated as verified, matching Convex Auth's own
 * default: providers marked `allowDangerousEmailAccountLinking` default to
 * verified, everything else follows the profile.
 */
export function isEmailVerified(args: {
  providerType: string;
  providerAllowsLinking?: boolean;
  profileEmailVerified?: boolean;
}): boolean {
  return (
    args.profileEmailVerified ??
    ((args.providerType === "oauth" || args.providerType === "oidc") &&
      args.providerAllowsLinking !== false)
  );
}
