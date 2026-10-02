import type { Id } from "./_generated/dataModel";

/**
 * Pass / access rules, in one place.
 *
 * A pass is bought per university year: paying 350 DZD unlocks the papers of
 * the year you pick, for three months. The student keeps full access to every
 * year they paid for and nothing else.
 *
 * `user.accessUntil` is the older all-years window. It is no longer sold; it
 * survives as a manual grant (see admin.grantPass) and still means "every
 * year", so admin comped access keeps working.
 */

/** One year-level pass held by a student. Mirrors users.passes entries. */
export type YearPass = {
  yearId: Id<"years">;
  accessUntil: number;
  grantedAt: number;
};

/** The parts of a user doc these rules read. Kept structural so any doc fits. */
export type AccessUser = {
  appRole?: string;
  /** All-years window (admin grants only). */
  accessUntil?: number;
  passes?: YearPass[];
} | null;

/** Admins bypass every check. */
export function isAdminUser(user: AccessUser): boolean {
  return user?.appRole === "admin";
}

/** Year passes that are still running, newest expiry first. */
export function activePasses(user: AccessUser, now = Date.now()): YearPass[] {
  const passes = user?.passes;
  if (!Array.isArray(passes)) return [];
  return passes
    .filter((p) => typeof p?.accessUntil === "number" && p.accessUntil > now)
    .sort((a, b) => b.accessUntil - a.accessUntil);
}

/** Ids of the years the student can open right now. */
export function activeYearIds(user: AccessUser, now = Date.now()): Id<"years">[] {
  if (isAdminUser(user)) return [];
  if (hasAllYearsAccess(user, now)) return []; // every year — no per-year list needed
  return activePasses(user, now).map((p) => p.yearId);
}

/** The all-years window, when it is still running. */
export function hasAllYearsAccess(user: AccessUser, now = Date.now()): boolean {
  return typeof user?.accessUntil === "number" && user.accessUntil > now;
}

/** Any live pass at all — all-years, or at least one year. */
export function hasAnyPass(user: AccessUser, now = Date.now()): boolean {
  if (isAdminUser(user)) return true;
  if (hasAllYearsAccess(user, now)) return true;
  return activePasses(user, now).length > 0;
}

/** Is this specific year unlocked? */
export function hasPassForYear(
  user: AccessUser,
  yearId: Id<"years"> | undefined,
  now = Date.now(),
): boolean {
  if (isAdminUser(user)) return true;
  if (hasAllYearsAccess(user, now)) return true;
  if (yearId === undefined) return false;
  return activePasses(user, now).some((p) => p.yearId === yearId);
}

/**
 * May this user open content belonging to `yearId`?
 * Content with no year (papers created before the year tree existed) follows
 * the "any live pass" rule, since there is nothing to buy separately.
 */
export function canAccessYear(
  user: AccessUser,
  yearId: Id<"years"> | undefined,
  now = Date.now(),
): boolean {
  return yearId === undefined ? hasAnyPass(user, now) : hasPassForYear(user, yearId, now);
}

/**
 * The furthest expiry the student holds, used for "valid through" labels.
 * Null when they hold nothing live.
 */
export function bestAccessUntil(user: AccessUser, now = Date.now()): number | null {
  const legacy = hasAllYearsAccess(user, now) ? (user?.accessUntil as number) : 0;
  const perYear = activePasses(user, now).reduce((max, p) => Math.max(max, p.accessUntil), 0);
  const best = Math.max(legacy, perYear);
  return best > 0 ? best : null;
}

/**
 * Add or extend one year pass, keeping the array sorted by year so the stored
 * document stays readable in the admin console. Returns the new array.
 */
export function withYearPass(
  existing: YearPass[] | undefined,
  yearId: Id<"years">,
  accessUntil: number,
  now = Date.now(),
): YearPass[] {
  const passes = Array.isArray(existing) ? [...existing] : [];
  const at = passes.findIndex((p) => p.yearId === yearId);
  if (at === -1) {
    passes.push({ yearId, accessUntil, grantedAt: now });
  } else {
    // Renewing stacks onto whatever is left of the current window.
    const base = Math.max(now, passes[at].accessUntil);
    passes[at] = { ...passes[at], accessUntil: base + (accessUntil - now) };
  }
  return passes.sort((a, b) => a.yearId.localeCompare(b.yearId));
}