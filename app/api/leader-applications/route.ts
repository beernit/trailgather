/**
 * POST /api/leader-applications — two modes:
 * 1. Member applies: must have attended at least 2 outings (check-in records).
 *    Admins are emailed. Application goes to `pending`.
 * 2. Admin decision: application_id + decision (approved/declined).
 *    Approving sets the member's role to leader.
 */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";
import { mailers } from "@/lib/email";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return NextResponse.redirect(new URL("/sign-in", req.url));
  let db;
  try {
    db = requireDb();
  } catch {
    return NextResponse.json({ error: "DATABASE_URL is not configured" }, { status: 501 });
  }
  const form = await req.formData();

  // Mode 2: admin decision.
  const applicationId = String(form.get("application_id") ?? "");
  const decision = String(form.get("decision") ?? "");
  if (applicationId && (decision === "approved" || decision === "declined")) {
    const roleRows = await db`SELECT role FROM members WHERE id = ${user.id} LIMIT 1`;
    if ((roleRows as { role: string }[])[0]?.role !== "admin") {
      return NextResponse.json({ error: "Only admins review leader applications" }, { status: 403 });
    }
    const updated = await db`
      UPDATE leader_applications SET status = ${decision}, reviewed_at = NOW()
      WHERE id = ${applicationId} AND status = 'pending'
      RETURNING member_id
    `;
    const memberId = (updated as { member_id: string }[])[0]?.member_id;
    if (memberId && decision === "approved") {
      await db`UPDATE members SET role = 'leader' WHERE id = ${memberId}`;
    }
    return NextResponse.redirect(new URL("/admin", req.url), 303);
  }

  // Mode 1: member applies.
  const attended = await db`
    SELECT COUNT(*)::int AS n FROM signups
    WHERE member_id = ${user.id} AND checked_in_at IS NOT NULL
  `;
  if (((attended as { n: number }[])[0]?.n ?? 0) < 2) {
    return NextResponse.redirect(
      new URL(`/account?error=${encodeURIComponent("You need to have attended at least 2 outings before applying to lead.")}`, req.url),
    );
  }
  const answers = {
    experience: String(form.get("experience") ?? ""),
    why: String(form.get("why") ?? ""),
    areas: String(form.get("areas") ?? ""),
  };
  await db`
    INSERT INTO leader_applications (member_id, answers, status)
    VALUES (${user.id}, ${JSON.stringify(answers)}::jsonb, 'pending')
  `;
  const admins = await db`SELECT email FROM members WHERE role = 'admin'`;
  const mrows = await db`SELECT first_name, last_name FROM members WHERE id = ${user.id} LIMIT 1`;
  const name = `${(mrows as any[])[0]?.first_name ?? ""} ${(mrows as any[])[0]?.last_name ?? ""}`.trim();
  for (const a of admins as { email: string }[]) {
    await mailers.leaderApplication(a.email, name || user.id);
  }
  return NextResponse.redirect(new URL("/account?applied=1", req.url), 303);
}
