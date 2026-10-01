// Convex Auth providers. Edit with care: providers here define how users sign in.

import { convexAuth } from "@convex-dev/auth/server";
import { Anonymous } from "@convex-dev/auth/providers/Anonymous";
import Google from "@auth/core/providers/google";
import { emailOtp } from "./auth/emailOtp";


export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [emailOtp, Anonymous, Google],
  callbacks: {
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
