import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

export function useAccess() {
  const state = useQuery(api.exams.getAccessState);
  return {
    state,
    signedIn: state?.signedIn ?? false,
    appRole: state?.appRole,
    isAdmin: state?.isAdmin ?? false,
    hasAccess: state?.hasAccess ?? false,
    accessUntil: state?.accessUntil ?? null,
  };
}
