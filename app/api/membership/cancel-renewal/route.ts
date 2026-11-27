/**
 * POST /api/membership/cancel-renewal — cancel auto-renewal.
 * The Stripe subscription is cancelled at period end; membership continues
 * until membership_expires_at. No refund of dues.
 */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";
import { getStripe } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return NextResponse.redirect(new URL("/sign-in", req.url));
  let db;
  try {
    db = requireDb();
  } catch {
    return NextResponse.json({ error: "DATABASE_URL is not configured" }, { status: 501 });
  }
  const mrows = await db`SELECT stripe_subscription_id FROM members WHERE id = ${user.id} LIMIT 1`;
  const subId = (mrows as { stripe_subscription_id: string | null }[])[0]?.stripe_subscription_id;
  const stripe = getStripe();
  if (stripe && subId) {
    try {
      await stripe.subscriptions.update(subId, { cancel_at_period_end: true });
    } catch (err) {
      console.error("[cancel-renewal] Stripe update failed:", err);
    }
  }
  return NextResponse.redirect(new URL("/account?renewal=cancelled", req.url), 303);
}
