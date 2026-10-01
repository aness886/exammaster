import { Email } from "@convex-dev/auth/providers/Email";
import { RandomReader, generateRandomString } from "@oslojs/crypto/random";

/**
 * Email OTP sign-in.
 *
 * Delivery is pluggable via env vars so the app isn't tied to one provider:
 *   EMAIL_PROVIDER_URL  — endpoint that accepts { to, otp, appName }
 *   EMAIL_API_KEY       — bearer token for that endpoint
 *   EMAIL_FROM          — optional "Name <address>" for the sender
 *
 * The defaults below are the Freebuff-hosted relay. It works out of the box,
 * but it is someone else's quota and service — set the vars above to use your
 * own provider (e.g. Resend) before you depend on this for real sign-ups.
 */
const ENDPOINT = process.env.EMAIL_PROVIDER_URL ?? "https://auth.freebuff.app/send_otp";
const API_KEY = process.env.EMAIL_API_KEY ?? "fb_email_2crN1hqIArZP2bEfvjp5Qik4";
const APP_NAME = process.env.EMAIL_APP_NAME ?? process.env.VLY_APP_NAME ?? "QuizPharm";

export const emailOtp = Email({
  id: "email-otp",
  maxAge: 60 * 15, // 15 minutes
  async generateVerificationToken() {
    const random: RandomReader = {
      read(bytes: Uint8Array) {
        crypto.getRandomValues(bytes);
      },
    };
    const alphabet = "0123456789";
    return generateRandomString(random, alphabet, 6);
  },
  async sendVerificationRequest({ identifier: email, token }) {
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": API_KEY,
        },
        body: JSON.stringify({
          to: email,
          otp: token,
          appName: APP_NAME,
          ...(process.env.EMAIL_FROM ? { from: process.env.EMAIL_FROM } : {}),
        }),
      });
      if (!res.ok) {
        throw new Error(`OTP delivery failed (${res.status}): ${await res.text()}`);
      }
    } catch (error) {
      // Surface the real cause in the Convex logs instead of a bare {} string.
      throw new Error(
        `Could not send the login code: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  },
});
