/**
 * Pure payment-matching rules, extracted from the Chargily action so they can be
 * unit tested without a Convex runtime or a live gateway.
 *
 * These guard the one thing that must never go wrong in this app: handing out
 * access that was never paid for. Every rule fails closed — a field we cannot
 * positively confirm is treated as a mismatch rather than waved through.
 */

/** What the app recorded when it created the checkout. */
export type PendingPayment = {
  amountPaid: number;
  currency: string;
  /** The year this purchase unlocks. */
  yearId?: string | null;
};

/** What Chargily reports back about a checkout. */
export type GatewayCheckout = {
  status?: string;
  amount?: number;
  currency?: string;
  success_url?: string;
  invoice_id?: string | null;
};

export type MatchResult =
  /** Paid, and every field we can check agrees. Safe to grant access. */
  | { ok: true; invoiceId?: string }
  /** Not paid yet, or the gateway response is unusable. Try the next one. */
  | { ok: false; reason: "not_paid" | "unusable_response" }
  /** Paid, but it does not match what we recorded. Never grant on this. */
  | { ok: false; reason: "gateway_mismatch" };

/**
 * Decide whether a gateway checkout may fulfil a pending payment row.
 *
 * `site` is the app origin (APP_URL). The `success_url` check is what stops a
 * checkout created against some other deployment from granting a pass here.
 */
export function matchCheckout(
  pending: PendingPayment,
  checkout: GatewayCheckout,
  site: string,
): MatchResult {
  if (checkout.status !== "paid") return { ok: false, reason: "not_paid" };

  // A response missing the fields we verify against is not something we can
  // confirm, so it must not grant access.
  if (typeof checkout.amount !== "number" || typeof checkout.currency !== "string") {
    return { ok: false, reason: "unusable_response" };
  }

  if (checkout.amount !== pending.amountPaid) return { ok: false, reason: "gateway_mismatch" };
  if (checkout.currency.toLowerCase() !== pending.currency.toLowerCase()) {
    return { ok: false, reason: "gateway_mismatch" };
  }

  const origin = site.replace(/\/$/, "");
  if (typeof checkout.success_url !== "string" || !checkout.success_url.startsWith(origin)) {
    return { ok: false, reason: "gateway_mismatch" };
  }

  return {
    ok: true,
    invoiceId: typeof checkout.invoice_id === "string" ? checkout.invoice_id : undefined,
  };
}
