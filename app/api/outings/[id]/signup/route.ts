/**
 * POST /api/outings/[id]/signup — sign up for an outing (or join the waitlist).
 * Members only, except one free trial outing for non-members (account + waiver
 * required). Capacity counts confirmed + offered signups.
 */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";
import { canSignUp } from "@/lib/membership";
import { occupiedSpots } from "@/lib/waitlist";
import { mailers } from "@/lib/email";
import { currentWaiver, hasSignedCurrent } from "@/lib/waiver";
import { formatClubDateTime } from "@/lib/time";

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

  const mrows = await db`SELECT * FROM members WHERE id = ${user.id} LIMIT 1`;
  const member = (mrows as any[])[0];
  if (!member) {
    return NextResponse.redirect(
      new URL(`/join?error=${encodeURIComponent("Complete your profile first.")}`, req.url),
    );
  }
  if (!hasSignedCurrent(member, await currentWaiver(db))) {
    return NextResponse.redirect(
      new URL(`/account?error=${encodeURIComponent("Sign the current waiver first, then sign up for the outing.")}`, req.url),
      303,
    );
  }
  const orows = await db`SELECT * FROM outings WHERE id = ${id} LIMIT 1`;
  const outing = (orows as any[])[0];
  if (!outing || outing.status !== "published") {
    return NextResponse.redirect(new URL("/outings", req.url));
  }
  const existing = await db`
    SELECT status FROM signups WHERE outing_id = ${id} AND member_id = ${user.id} LIMIT 1
  `;
  if ((existing as any[]).length > 0) {
    return NextResponse.redirect(new URL(`/outings/${id}`, req.url));
  }

  const isTrial = member.status === "no_membership_yet";
  if (isTrial) {
    if (member.trial_used_at) {
      return NextResponse.redirect(new URL("/join", req.url));
    }
  } else if (!canSignUp(member.status)) {
    return NextResponse.redirect(
      new URL(`/outings/${id}?error=${encodeURIComponent("Your membership does not allow sign-ups right now. Renew or rejoin from the Join page.")}`, req.url),
    );
  }

  const occupied = await occupiedSpots(db, id);
  const form = await req.formData().catch(() => null);
  const wantsWaitlist = form?.get("waitlist") === "1";
  const status = occupied < outing.capacity && !wantsWaitlist ? "confirmed" : "waitlist";

  await db`
    INSERT INTO signups (outing_id, member_id, status)
    VALUES (${id}, ${user.id}, ${status})
  `;
  if (isTrial) {
    await db`UPDATE members SET trial_used_at = NOW() WHERE id = ${user.id}`;
  }
  if (status === "confirmed") {
    await mailers.outingConfirmation(
      member.email,
      outing.title,
      formatClubDateTime(outing.starts_at),
    );
    return NextResponse.redirect(
      new URL(`/outings/${id}?${isTrial ? "trial=1" : "signedup=1"}`, req.url),
      303,
    );
  }
  return NextResponse.redirect(new URL(`/outings/${id}?waitlisted=1`, req.url), 303);
}
