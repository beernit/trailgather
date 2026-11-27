/**
 * POST /api/checkout — start Stripe Checkout (mode: subscription, $49/year).
 * The member id is passed in Checkout metadata so the webhook can link the
 * session back to the member (spec 3A).
 */
import { NextRequest, NextResponse } from "next/server";
import { requireStripe, membershipPriceId, appUrl } from "@/lib/stripe";
import { getCurrentUser, isAuthConfigured } from "@/lib/auth";
import { getDb, isDbConfigured } from "@/lib/db";

export async function POST(req: NextRequest) {
  if (!isAuthConfigured()) {
    return NextResponse.json({ error: "Sign-in is not configured" }, { status: 501 });
  }
  const user = await getCurrentUser().catch(() => null);
  if (!user) return NextResponse.redirect(new URL("/sign-in", req.url));

  let stripe;
  try {
    stripe = requireStripe();
  } catch {
    return NextResponse.json({ error: "Stripe is not configured" }, { status: 501 });
  }

  let customerId: string | undefined;
  if (isDbConfigured()) {
    try {
      const db = getDb();
      const rows = await db`SELECT stripe_customer_id FROM members WHERE id = ${user.id} LIMIT 1`;
      customerId = (rows as { stripe_customer_id: string | null }[])[0]?.stripe_customer_id ?? undefined;
    } catch {
      customerId = undefined;
    }
  }

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: membershipPriceId(), quantity: 1 }],
    customer: customerId,
    customer_email: customerId ? undefined : (user.email ?? undefined),
    metadata: { member_id: user.id },
    subscription_data: { metadata: { member_id: user.id } },
    success_url: `${appUrl()}/account?joined=1`,
    cancel_url: `${appUrl()}/join?cancelled=1`,
  });
  if (!session.url) return NextResponse.json({ error: "Checkout session has no URL" }, { status: 500 });
  return NextResponse.redirect(session.url, 303);
}
