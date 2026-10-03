import { v } from "convex/values";
import { action, httpAction, query } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";
import { matchCheckout } from "./paymentMatch";
// 350 DZD per university year. Every year costs the same: a pass unlocks one
// year of the bank, never the whole catalogue.
// IMPORTANT: Chargily treats DZD amounts as whole dinars — it has no minor
// unit for this currency. Sending 35000 renders as "35,000.00 DZD" on the
// hosted checkout, so every amount here must be a plain dinar figure.
const YEAR_PRICE = 350; // DZD, same for every year
const CURRENCY = "dzd";
const PASS_DAYS = 90; // three months of access per year pass

/** Unix ms a pass bought right now would expire at. */
function passExpiry(from = Date.now()): number {
  return from + PASS_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * Group pricing: buying several passes at once is cheaper per seat.
 * [minimum seats, price per seat in DZD]
 */
const GROUP_TIERS: [number, number][] = [
  [10, 250], // 10+ seats → 250 DZD each
  [5, 300], // 5–9 seats → 300 DZD each
];

/** Price for `seats` passes, applying the best qualifying tier. */
export function priceForSeats(seats: number): { unit: number; total: number; seats: number } {
  const n = Math.max(1, Math.min(100, Math.round(seats || 1)));
  for (const [min, unit] of GROUP_TIERS) {
    if (n >= min) return { unit, total: unit * n, seats: n };
  }
  return { unit: YEAR_PRICE, total: YEAR_PRICE * n, seats: n };
}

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
  return (process.env.APP_URL ?? "http://localhost:5173").replace(/\/$/, "");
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
 * Create a Chargily Pay checkout (hosted page) for one year's pass.
 * Students pay with their CIB / Edahabia card — the same rails as Baridi Mob.
 * `yearId` is what the pass unlocks: the student gets that year and nothing
 * else, so it is recorded on the payment before checkout is returned.
 */
export const createCheckoutSession = action({
  args: {
    seats: v.optional(v.number()),
    locale: v.optional(v.string()),
    yearId: v.optional(v.id("years")),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");

    const yearId = args.yearId ?? null;
    if (!yearId) throw new Error("Pick the year you want a pass for.");
    const year = await ctx.runQuery(api.content.getYearTitle, { yearId });
    if (!year) throw new Error("That year no longer exists.");

    const { unit, total, seats } = priceForSeats(args.seats ?? 1);
    // Chargily renders its hosted page in whatever locale we pass. Without this
    // it falls back to a mix of Arabic and untranslated English, which reads as
    // broken RTL on the checkout screen.
    const locale = ["ar", "fr", "en"].includes(args.locale ?? "") ? args.locale : "fr";

    const secret = chargilySecret();
    const site = appUrl();
    const res = await fetch(`${chargilyBase()}/checkouts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: total,
        currency: CURRENCY,
        success_url: `${site}/billing?paid=1`,
        failure_url: `${site}/pricing`,
        locale,
        description:
          seats > 1
            ? `QuizPharm - Pass ${year} x${seats}`
            : `QuizPharm - Pass ${year}`,
        metadata: { userId, seats, unit, yearId },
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
      amountPaid: total,
      currency: CURRENCY,
      seats,
      yearId,
      accessUntil: passExpiry(),
    });

    return checkoutUrl;
  },
});

/** Group pricing table for the pricing page (no secrets involved). */
export const getPricingTiers = query({
  args: {},
  handler: async () => ({
    // Every year costs the same, so one number drives the whole pricing page.
    yearPrice: YEAR_PRICE,
    passDays: PASS_DAYS,
    single: { seats: 1, unit: YEAR_PRICE, total: YEAR_PRICE },
    tiers: GROUP_TIERS.map(([min, unit]) => ({
      minSeats: min,
      unit,
      total: unit * min,
    })),
  }),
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

    for (const { chargilyCheckoutId, amountPaid, currency, accessUntil, yearId } of pending) {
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
          ensureFor: { userId, amountPaid, currency, accessUntil, yearId },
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
