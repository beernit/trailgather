/**
 * GET /api/cron/daily — daily background job (spec 3A).
 * - Members still in `grace` whose 5-day window has expired move to `lapsed`,
 *   future sign-ups are cancelled, and a final email is sent.
 * - Stale waitlist offers are expired.
 *
 * Scheduled in vercel.json. Vercel Cron sends a GET with CRON_SECRET as a
 * Bearer token. POST also works for running it by hand.
 */
import { NextRequest, NextResponse } from "next/server";
import { requireDb } from "@/lib/db";
import { mailers } from "@/lib/email";
import { isGraceExpired } from "@/lib/membership";
import { expireStaleOffers } from "@/lib/waitlist";

async function runDailyJob(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 501 });
  }
  const auth = req.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let db;
  try {
    db = requireDb();
  } catch {
    return NextResponse.json({ error: "DATABASE_URL is not configured" }, { status: 501 });
  }

  const graceRows = await db`
    SELECT id, email, grace_started_at FROM members WHERE status = 'grace'
  `;
  let lapsed = 0;
  for (const m of graceRows as { id: string; email: string; grace_started_at: string }[]) {
    if (!isGraceExpired(m.grace_started_at)) continue;
    await db`UPDATE members SET status = 'lapsed', grace_started_at = NULL WHERE id = ${m.id}`;
    await db`
      UPDATE signups SET status = 'canceled', canceled_at = NOW()
      WHERE member_id = ${m.id} AND status IN ('confirmed', 'waitlist', 'offered')
        AND outing_id IN (SELECT id FROM outings WHERE starts_at > NOW())
    `;
    await mailers.graceFinal(m.email);
    lapsed++;
  }
  await expireStaleOffers(db);
  return NextResponse.json({ ok: true, lapsed });
}

export const GET = runDailyJob;
export const POST = runDailyJob;
