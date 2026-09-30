import { v } from "convex/values";
import { action, httpAction } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";

// 350 DZD semester pass — Chargily Pay amounts are in centimes (DZD × 100).
const SEMESTER_PRICE = 35000; // 350.00 DZD in centimes
const CURRENCY = "dzd";
const SEMESTER_DAYS = 150; // ~ one semester of access

function chargilySecret() {
  const key = process.env.CHARGILY_SECRET_KEY;
  if (!key) throw new Error("Chargily Pay is not configured (missing CHARGILY_SECRET_KEY).");
  return key;
}

function chargilyBase() {
  // Test keys → https://pay.chargily.net/test/api/v2
  // Live keys → https://pay.chargily.net/live/api/v2
  return process.env.CHARGILY_API_BASE ?? "https://pay.chargily.net/test/api/v2";
}

function appUrl() {
  // The URL students are returned to after paying / cancelling — the app
  // (frontend) domain, not the Convex backend domain.
  return (
    process.env.APP_URL ??
    process.env.VLY_APP_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:5173"
  ).replace(/\/$/, "");
}

/** HMAC-SHA256 over the raw webhook body, hex-encoded (Chargily's signature). */
async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Create a Chargily Pay checkout (hosted page) for the semester pass.
 * Students pay with their CIB / Edahabia card — the same rails as Baridi Mob.
 * Called from the client when the student clicks "Buy semester pass".
 */
export const createCheckoutSession = action({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const user = await ctx.runQuery(api.users.currentUser);
    const email = user?.email ?? undefined;

    const secret = chargilySecret();
    const site = appUrl();
    const res = await fetch(`${chargilyBase()}/checkouts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: SEMESTER_PRICE,
        currency: CURRENCY,
        success_url: `${site}/billing?paid=1`,
        failure_url: `${site}/pricing`,
        description: "QuizPharm Semester Pass",
        metadata: { userId },
      }),
    });
    const checkout = await res.json();
    if (!res.ok) {
      throw new Error(`Chargily checkout failed: ${checkout?.message ?? res.status}`);
    }
    const checkoutId = checkout.id as string;
    const checkoutUrl = checkout.checkout_url as string;
    if (!checkoutId || !checkoutUrl) throw new Error("Chargily returned an invalid checkout.");

    // Record the pending payment so the webhook can find and fulfill it.
    await ctx.runMutation(api.exams.recordPendingPayment, {
      chargilyCheckoutId: checkoutId,
      amountPaid: SEMESTER_PRICE,
      currency: CURRENCY,
      accessUntil: Date.now() + SEMESTER_DAYS * 24 * 60 * 60 * 1000,
    });

    return checkoutUrl;
  },
});

/**
 * Success-return fallback: looks up the signed-in buyer's most recent pending
 * checkout with Chargily and fulfills it if the gateway reports it paid.
 *
 * This avoids depending on query-string placeholders in success_url (which
 * Chargily may not expand), and it can even recover the pending row if it was
 * never recorded. Idempotent — fulfillment itself de-dupes, so calling this
 * after the webhook has landed is harmless.
 */
export const verifyLatestPendingCheckout = action({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");

    const pending = await ctx.runQuery(api.exams.listMyPendingPayments);
    if (pending.length === 0) {
      throw new Error("No pending payment found for your account.");
    }

    const site = appUrl();
    const headers = { Authorization: `Bearer ${chargilySecret()}` };

    for (const { chargilyCheckoutId, amountPaid, currency, accessUntil } of pending) {
      const res = await fetch(`${chargilyBase()}/checkouts/${chargilyCheckoutId}`, { headers });
      const checkout = await res.json();
      if (!res.ok) continue; // missing/unknown checkout — try the next one

      const paid = checkout.status === "paid";
      const amountMatches =
        typeof checkout.amount === "number" ? checkout.amount === amountPaid : true;
      const currencyMatches =
        typeof checkout.currency === "string"
          ? checkout.currency.toLowerCase() === currency.toLowerCase()
          : true;
      const fromOurSite =
        typeof checkout.success_url === "string"
          ? checkout.success_url.startsWith(`${site}/billing`)
          : true;

      if (paid && amountMatches && currencyMatches && fromOurSite) {
        await ctx.runMutation(internal.exams.fulfillPayment, {
          chargilyCheckoutId,
          chargilyPaymentId:
            typeof checkout.invoice_id === "string" ? checkout.invoice_id : undefined,
          paidAt: Date.now(),
          ensureFor: { userId, amountPaid, currency, accessUntil },
        });
        return true;
      }
      if (paid) {
        throw new Error("Payment verification failed (gateway mismatch).");
      }
    }

    throw new Error("Payment has not completed yet.");
  },
});

/**
 * Chargily webhook receiver. Verifies the HMAC-SHA256 signature (header
 * "signature", computed over the raw body with the secret key) and fulfills
 * the payment by marking it paid and extending the buyer's semester access.
 */
const handleChargilyWebhook = httpAction(async (ctx, request) => {
  const secret = process.env.CHARGILY_SECRET_KEY;
  if (!secret) return new Response("Chargily not configured", { status: 500 });

  const signature = request.headers.get("signature");
  if (!signature) return new Response("Missing signature", { status: 400 });

  const payload = await request.text();
  const computed = await hmacSha256Hex(secret, payload);
  if (computed !== signature) {
    console.error("Chargily webhook signature verification failed");
    return new Response("Invalid signature", { status: 400 });
  }

  let event: { type?: string; data?: { id?: string; invoice_id?: string | null } };
  try {
    event = JSON.parse(payload);
  } catch {
    return new Response("Invalid payload", { status: 400 });
  }

  if (event.type === "checkout.paid" && event.data?.id) {
    await ctx.runMutation(internal.exams.fulfillPayment, {
      chargilyCheckoutId: event.data.id,
      chargilyPaymentId:
        typeof event.data.invoice_id === "string" ? event.data.invoice_id : undefined,
      paidAt: Date.now(),
    });
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});

export { handleChargilyWebhook };
