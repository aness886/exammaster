import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

/**
 * Who the signed-in student is and which years they hold a pass for.
 *
 * Passes are bought per university year, so almost every screen needs more than
 * a yes/no `hasAccess`: the dashboard and pricing page both render per-year
 * state. `hasPassFor` is the single place that answers "can I open this year?".
 */
export function useAccess() {
  const state = useQuery(api.quality.getAccessState);
  const passes = state?.passes ?? [];
  const owned = new Set((state?.activeYearIds ?? []).map(String));
  const expiry = new Map(passes.map((p) => [String(p.yearId), p.accessUntil]));

  return {
    state,
    signedIn: state?.signedIn ?? false,
    appRole: state?.appRole,
    isAdmin: state?.isAdmin ?? false,
    /** At least one live pass (admins always). */
    hasAccess: state?.hasAccess ?? false,
    /** Farthest live expiry — the "valid through" label. */
    accessUntil: state?.accessUntil ?? null,
    /** Live year passes, soonest expiry first. */
    passes,
    /** Every year is open (admin, or an all-years grant). */
    hasAllYears: state?.allYears ?? false,
    hasPassFor: (yearId: string | null | undefined) =>
      yearId
        ? (state?.allYears ?? false) || owned.has(String(yearId))
        : (state?.hasAccess ?? false),
    expiryFor: (yearId: string | null | undefined) =>
      yearId ? (expiry.get(String(yearId)) ?? null) : null,
    name: state?.name ?? null,
    email: state?.email ?? null,
  };
}