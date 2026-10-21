import { v } from "convex/values";
import { action, httpAction, query, type QueryCtx } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";
import { matchCheckout } from "./paymentMatch"; // ← ADDED

// 350 DZD per university year. Every year costs the same: a pass unlocks one
// year of the bank, never the whole catalogue.
// IMPORTANT: Chargily treats DZD amounts as whole dinars — it has no minor
// unit for this currency. Sending 35000 renders as "35,000.00 DZD" on the
// hosted checkout, so every amount here must be a plain dinar figure.
const CURRENCY = "dzd";
const PASS_DAYS = 90; // three months of access per year pass

// Admin-editable prices. Used as-is until the admin saves, and as the
// fallback while the pricing table is still empty.
export type PricingConfig = { yearPrice: number; tiers: { minSeats: number; unit: number }[] };
const DEFAULT_PRICING: PricingConfig = {
  yearPrice: 350, // DZD, same for every year
  tiers: [
    { minSeats: 10, unit: 250 }, // 10+ seats → 250 DZD each
    { minSeats: 5, unit: 300 }, // 5–9 seats → 300 DZD each
  ],
};

/** Site-wide pass prices (the admin console saves them). */
export async function readPricingConfig(ctx: QueryCtx): Promise<PricingConfig> {
  const doc = await ctx.db.query("pricing").first();
  return doc ? { yearPrice: doc.yearPrice, tiers: doc.tiers } : DEFAULT_PRICING;
}

/** Unix ms a pass bought right now would expire at. */
function passExpiry(from = Date.now()): number {
  return from + PASS_DAYS * 24 * 60 * 60 * 1000;
}

/** Price for `seats` passes, applying the best qualifying tier. */
export function priceForSeats(
  seats: number,
  pricing: PricingConfig,
): { unit: number; total: number; seats: number } {
  const n = Math.max(1, Math.min(100, Math.round(seats || 1)));
  for (const { minSeats, unit } of pricing.tiers) {
    if (n >= minSeats) return { unit, total: unit * n, seats: n };
  }
  return { unit: pricing.yearPrice, total: pricing.yearPrice * n, seats: n };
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

    const pricing = await ctx.runQuery(api.payments.getPricingTiers, {});
    const { unit, total, seats } = priceForSeats(args.seats ?? 1, pricing);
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
    await ctx.runMutation(api.quality.recordPendingPayment, {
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
  handler: async (ctx) => {
    const pricing = await readPricingConfig(ctx);
    // Every year costs the same, so one number drives the whole pricing page.
    return {
      yearPrice: pricing.yearPrice,
      passDays: PASS_DAYS,
      single: { seats: 1, unit: pricing.yearPrice, total: pricing.yearPrice },
      tiers: pricing.tiers.map((t) => ({
        minSeats: t.minSeats,
        unit: t.unit,
        total: t.unit * t.minSeats,
      })),
    };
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

    const pending = await ctx.runQuery(api.quality.listMyPendingPayments);
    if (pending.length === 0) {
      throw new Error("No pending payment found for your account.");
    }

    const site = appUrl();
    const headers = { Authorization: `Bearer ${chargilySecret()}` };

    for (const { chargilyCheckoutId, amountPaid, currency, accessUntil, yearId } of pending) {
      // Legacy rows can predate the checkout id; nothing to reconcile there.
      if (!chargilyCheckoutId) continue;
      const res = await fetch(`${chargilyBase()}/checkouts/${chargilyCheckoutId}`, { headers });
      const checkout = await res.json();
      if (!res.ok) continue; // missing/unknown checkout — try the next one

      // ← REPLACED (see below)
      // The grant rules live in paymentMatch.ts so they can be unit tested.
      const match = matchCheckout({ amountPaid, currency, yearId }, checkout, site);
      if (match.ok) {
        await ctx.runMutation(internal.quality.fulfillPayment, {
          chargilyCheckoutId,
          chargilyPaymentId: match.invoiceId,
          paidAt: Date.now(),
          ensureFor: { userId, amountPaid, currency, accessUntil, yearId },
        });
        return true;
      }
      if (match.reason === "gateway_mismatch") {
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
    await ctx.runMutation(internal.quality.fulfillPayment, {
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
