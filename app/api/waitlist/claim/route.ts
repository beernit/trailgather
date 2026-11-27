/**
 * GET /api/waitlist/claim?signup=<id> — claim a waitlist offer.
 * The offer is valid for 24 hours from when it was made, or until the outing
 * starts, whichever is sooner. Claiming confirms the spot and notifies the leader.
 */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { WAITLIST_CLAIM_HOURS } from "@/lib/waitlist";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return NextResponse.redirect(new URL("/sign-in", req.url));
  let db;
  try {
    db = requireDb();
  } catch {
    return NextResponse.json({ error: "DATABASE_URL is not configured" }, { status: 501 });
  }
  const signupId = req.nextUrl.searchParams.get("signup") ?? "";
  const rows = await db`
    SELECT s.*, o.title, o.starts_at, o.leader_id
    FROM signups s JOIN outings o ON o.id = s.outing_id
    WHERE s.id = ${signupId} AND s.member_id = ${user.id} LIMIT 1
  `;
  const row = (rows as any[])[0];
  if (!row || row.status !== "offered") {
    return NextResponse.redirect(new URL("/outings?error=" + encodeURIComponent("That waitlist offer is no longer available."), req.url));
  }
  const offeredAt = new Date(row.offered_at ?? row.created_at).getTime();
  const deadline = Math.min(
    offeredAt + WAITLIST_CLAIM_HOURS * 60 * 60 * 1000,
    new Date(row.starts_at).getTime(),
  );
  if (Date.now() > deadline) {
    await db`UPDATE signups SET status = 'waitlist' WHERE id = ${signupId}`;
    return NextResponse.redirect(new URL(`/outings/${row.outing_id}?error=` + encodeURIComponent("That offer expired. You're back on the waitlist."), req.url));
  }
  await db`UPDATE signups SET status = 'confirmed' WHERE id = ${signupId}`;
  const lrows = await db`SELECT email FROM members WHERE id = ${row.leader_id} LIMIT 1`;
  const leaderEmail = (lrows as { email: string }[])[0]?.email;
  const mrows = await db`SELECT first_name, last_name FROM members WHERE id = ${user.id} LIMIT 1`;
  const name = `${(mrows as any[])[0]?.first_name ?? ""} ${(mrows as any[])[0]?.last_name ?? ""}`.trim();
  if (leaderEmail) {
    await sendEmail({
      to: leaderEmail,
      subject: `Waitlist spot claimed: ${row.title}`,
      html: `<p>${name || "A member"} claimed the waitlist spot on <strong>${row.title}</strong>.</p>`,
    });
  }
  return NextResponse.redirect(new URL(`/outings/${row.outing_id}?signedup=1`, req.url), 303);
}
