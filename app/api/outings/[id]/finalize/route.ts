/**
 * POST /api/outings/[id]/finalize — leader marks attendance final.
 * No-shows are counted only after this point. Then automatic badges are
 * evaluated for attendees, and members who just hit their 2nd no-show in a
 * rolling year get the soft warning email.
 */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";
import { awardAutomaticBadges } from "@/lib/badges";
import { countNoShowsRollingYear } from "@/lib/noshows";
import { mailers } from "@/lib/email";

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
  const orows = await db`SELECT * FROM outings WHERE id = ${id} LIMIT 1`;
  const outing = (orows as any[])[0];
  if (!outing) return NextResponse.redirect(new URL("/leader", req.url));
  const roleRows = await db`SELECT role FROM members WHERE id = ${user.id} LIMIT 1`;
  const role = (roleRows as { role: string }[])[0]?.role;
  if (outing.leader_id !== user.id && role !== "admin") {
    return NextResponse.json({ error: "Only the outing's leader can mark attendance final" }, { status: 403 });
  }

  await db`UPDATE outings SET attendance_finalized_at = NOW() WHERE id = ${id}`;
  const signups = await db`
    SELECT s.member_id, m.email FROM signups s JOIN members m ON m.id = s.member_id
    WHERE s.outing_id = ${id} AND s.status IN ('confirmed', 'canceled')
  `;
  for (const s of signups as { member_id: string; email: string }[]) {
    await awardAutomaticBadges(db, s.member_id);
    const count = await countNoShowsRollingYear(db, s.member_id);
    if (count === 2) await mailers.noShowWarning(s.email, 2);
  }
  return NextResponse.redirect(new URL("/leader?finalized=1", req.url), 303);
}
