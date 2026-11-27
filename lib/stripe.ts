/**
 * Stripe client (lazy) + Checkout helpers.
 * Membership is a $49/year recurring Price; Checkout runs in subscription
 * mode and Stripe Billing handles auto-renewal (spec 3A).
 */
import Stripe from "stripe";

let cached: Stripe | null = null;

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function getStripe(): Stripe | null {
  if (!isStripeConfigured()) return null;
  if (!cached) {
    cached = new Stripe(process.env.STRIPE_SECRET_KEY as string, {
      apiVersion: "2025-08-27.basil",
    });
  }
  return cached;
}

export function requireStripe(): Stripe {
  const stripe = getStripe();
  if (!stripe) {
    const err = new Error("STRIPE_SECRET_KEY is not configured");
    (err as Error & { code: string }).code = "STRIPE_NOT_CONFIGURED";
    throw err;
  }
  return stripe;
}

/** The yearly $49 membership Price id (set in Stripe; see README). */
export function membershipPriceId(): string {
  const id = process.env.STRIPE_MEMBERSHIP_PRICE_ID;
  if (!id) throw new Error("STRIPE_MEMBERSHIP_PRICE_ID is not configured");
  return id;
}

export function appUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}
