import { api } from "@/convex/_generated/api";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useQuery } from "convex/react";

export function useAuth() {
  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const user = useQuery(api.users.currentUser);
  const { signIn, signOut } = useAuthActions();

  // A session cookie can outlive its user row (the row was deleted while the
  // browser stayed signed in). Convex then runs every per-user query
  // unauthenticated, so pages render as signed-in-but-empty ("No years yet").
  // Treat the dangling session as signed out; the next sign-in rebuilds the
  // row via createOrUpdateUser.
  const signedIn = isAuthenticated && user !== null;

  // Derive isLoading directly from the dependencies instead of managing separate state
  const isLoading = isAuthLoading || user === undefined;

  return {
    isLoading,
    isAuthenticated: signedIn,
    user,
    signIn,
    signOut,
  };
}
