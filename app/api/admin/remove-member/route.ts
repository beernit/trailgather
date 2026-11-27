/**
 * POST /api/admin/remove-member — admin removes a member (3 no-shows in a
 * rolling year, or other cause). The member is inactive for 12 months:
 * future sign-ups are cancelled, auto-renewal stops (Stripe subscription
 * cancelled, no refund), login keeps working.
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
  const roleRows = await db`SELECT role FROM members WHERE id = ${user.id} LIMIT 1`;
  if ((roleRows as { role: string }[])[0]?.role !== "admin") {
    return NextResponse.json({ error: "Only admins can remove members" }, { status: 403 });
  }
  const form = await req.formData();
  const memberId = String(form.get("member_id") ?? "");
  if (!memberId) return NextResponse.redirect(new URL("/admin", req.url));

  const mrows = await db`SELECT stripe_subscription_id FROM members WHERE id = ${memberId} LIMIT 1`;
  const subId = (mrows as { stripe_subscription_id: string | null }[])[0]?.stripe_subscription_id;
  const stripe = getStripe();
  if (stripe && subId) {
    try {
      await stripe.subscriptions.cancel(subId);
    } catch (err) {
      console.error("[admin/remove-member] Stripe cancel failed:", err);
    }
  }
  await db`
    UPDATE members
    SET status = 'removed', removed_at = NOW(), stripe_subscription_id = NULL
    WHERE id = ${memberId}
  `;
  await db`
    UPDATE signups SET status = 'canceled', canceled_at = NOW()
    WHERE member_id = ${memberId} AND status IN ('confirmed', 'waitlist', 'offered')
      AND outing_id IN (SELECT id FROM outings WHERE starts_at > NOW())
  `;
  return NextResponse.redirect(new URL("/admin?removed=1", req.url), 303);
}
