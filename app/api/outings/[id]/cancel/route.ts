/**
 * POST /api/outings/[id]/cancel — cancel a sign-up.
 * Cancelling inside the cut-off window (2h, or the leader's longer cut-off)
 * is allowed but counts as a no-show once attendance is finalised.
 * Cancelling frees the spot: the next waitlisted person is offered it.
 */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";
import { offerNextSpot } from "@/lib/waitlist";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getCurrentUser().catch(() => null);
  if (!user) return NextResponse.redirect(new URL("/sign-in", req.url));
  let db;
  try {
    db = requireDb();
  } catch {
    return NextResponse.json({ error: "DATABASE_URL is not configured" }, { status: 501 });
  }
  const orows = await db`SELECT id, title, starts_at FROM outings WHERE id = ${id} LIMIT 1`;
  const outing = (orows as any[])[0];
  if (!outing) return NextResponse.redirect(new URL("/outings", req.url));

  await db`
    UPDATE signups SET status = 'canceled', canceled_at = NOW()
    WHERE outing_id = ${id} AND member_id = ${user.id} AND status IN ('confirmed', 'waitlist', 'offered')
  `;
  // Offer the freed spot to the next waitlisted member (if any).
  const leaderRows = await db`
    SELECT m.email FROM outings o JOIN members m ON m.id = o.leader_id WHERE o.id = ${id} LIMIT 1
  `;
  await offerNextSpot(
    db,
    id,
    outing.title,
    new Date(outing.starts_at),
    (leaderRows as { email: string }[])[0]?.email ?? null,
  );
  return NextResponse.redirect(new URL(`/outings/${id}?cancelled=1`, req.url), 303);
}
