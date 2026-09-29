import Stripe from "stripe";
import { v } from "convex/values";
import { action, httpAction } from "./_generated/server";
import { internal, api } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";

const SEMESTER_PRICE = 4900; // $49.00 semester pass, in cents
const CURRENCY = "usd";
const SEMESTER_DAYS = 150; // ~ one semester of access

function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe is not configured (missing STRIPE_SECRET_KEY).");
  return new Stripe(key);
}

/**
 * Create a Stripe Checkout session (hosted page) for the semester pass.
 * Called from the client when the student clicks "Buy semester pass".
 */
export const createCheckoutSession = action({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const user = await ctx.runQuery(api.users.currentUser);
    const email = user?.email ?? undefined;

    const stripe = stripeClient();
    const siteUrl = process.env.VLY_APP_URL ?? "http://localhost:5173";

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: CURRENCY,
            unit_amount: SEMESTER_PRICE,
            product_data: {
              name: "QuizHall Semester Pass",
              description: "Unlimited access to every exam for the full semester.",
            },
          },
        },
      ],
      metadata: { userId },
      success_url: `${siteUrl}/billing?paid=1`,
      cancel_url: `${siteUrl}/pricing`,
    });

    // Record the pending payment so the webhook can find and fulfill it.
    await ctx.runMutation(api.exams.recordPendingPayment, {
      stripeSessionId: session.id,
      amountPaid: SEMESTER_PRICE,
      currency: CURRENCY,
      accessUntil: Date.now() + SEMESTER_DAYS * 24 * 60 * 60 * 1000,
    });

    return session.url;
  },
});

/**
 * Stripe webhook receiver. Verifies the signature and fulfills the payment by
 * marking it paid and extending the buyer's semester access.
 */
const handleStripeWebhook = httpAction(async (ctx, request) => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const webhookKey = process.env.STRIPE_SECRET_KEY;
  if (!secret || !webhookKey) {
    return new Response("Stripe not configured", { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });

  const payload = await request.text();
  const stripe = new Stripe(webhookKey);

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(payload, signature, secret);
  } catch (err) {
    console.error("Stripe webhook signature verification failed", err);
    return new Response("Invalid signature", { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.payment_status === "paid" || session.status === "complete") {
      const paymentIntentId =
        typeof session.payment_intent === "string" ? session.payment_intent : undefined;
      await ctx.runMutation(internal.exams.fulfillPayment, {
        stripeSessionId: session.id,
        stripePaymentIntentId: paymentIntentId,
        paidAt: Date.now(),
      });
    }
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});

export { handleStripeWebhook };
