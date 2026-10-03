// Convex Auth providers. Edit with care: providers here define how users sign in.

import { convexAuth } from "@convex-dev/auth/server";
import type { DatabaseWriter } from "./_generated/server";
import type { DataModel } from "./_generated/dataModel";
import { Anonymous } from "@convex-dev/auth/providers/Anonymous";
import Google from "@auth/core/providers/google";
import { emailOtp } from "./auth/emailOtp";
import { isEmailVerified, planUserUpsert } from "./userUpsert";


export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [emailOtp, Anonymous, Google],
  callbacks: {
    /**
     * Why this exists: an account row that outlives its user document locks
     * that address out of signing in forever.
     *
     * Convex Auth's built-in `createOrUpdateUser` takes the `userId` off the
     * account row and patches that document. If the document is gone, the
     * patch throws ("either the user has been deleted but their account has
     * not") and the whole sign-in fails — for every provider, Google included.
     * The browser lands back on /auth with no error shown, which is exactly the
     * silent loop that happened after an admin removed an account.
     *
     * So: treat a missing user document as "no existing user" and create a
     * fresh one. Convex Auth then repoints the account row at it, which heals
     * the dangling link as a side effect — including links stranded before this
     * fix existed, without a cleanup script.
     */
    async createOrUpdateUser(ctx, { existingUserId, provider, profile }) {
      const emailVerified = isEmailVerified({
        providerType: provider.type,
        providerAllowsLinking:
          "allowDangerousEmailAccountLinking" in provider
            ? provider.allowDangerousEmailAccountLinking
            : undefined,
        profileEmailVerified: profile.emailVerified,
      });

      // `ctx.db.get` resolves null when the document behind the account row is
      // gone — the state an admin account removal leaves behind.
      const existingUser =
        existingUserId !== null ? await ctx.db.get(existingUserId) : null;

      // Same email-verified account linking Convex Auth does by default, so
      // signing in with a second provider still lands on the same user.
      // The callback's ctx is typed against `AnyDataModel`, which knows
      // nothing of the app's `email` index; narrow it to the real database.
      const email = typeof profile.email === "string" ? profile.email : null;
      const db = ctx.db as DatabaseWriter;
      const emailMatches =
        email !== null && emailVerified
          ? await db
              .query("users")
              .withIndex("email", (q) => q.eq("email", email))
              .filter((q) => q.neq(q.field("emailVerificationTime"), undefined))
              .take(2)
          : [];

      const plan = planUserUpsert({
        existingUser,
        danglingUserId: existingUserId,
        emailMatches,
        profile,
        emailVerified,
      });

      if (plan.action === "patch") {
        await db.patch(plan.userId as never, plan.fields as never);
        return plan.userId as never;
      }
      return await db.insert("users", plan.fields as never);
    },
    // The backend domain (SITE_URL = *.convex.site) only serves API routes,
    // so the default "SITE_URL + relative path" post-OAuth redirect lands on
    // "No matching routes found". Resolve relative redirects against the app
    // domain instead (APP_URL, e.g. https://your-app.vercel.app).
    async redirect({ redirectTo }) {
      const appUrl = process.env.APP_URL;
      if (appUrl && (redirectTo.startsWith("?") || redirectTo.startsWith("/"))) {
        return `${appUrl.replace(/\/$/, "")}${redirectTo}`;
      }
      return `${siteUrl()}${redirectTo}`;
    },
  },
});

function siteUrl() {
  return process.env.SITE_URL?.replace(/\/$/, "") ?? "http://localhost:5173";
}
