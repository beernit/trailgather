/**
 * POST /api/messages — a signed-up member messages the leader of an outing
 * (private; only the leader sees it). The leader is emailed a notification.
 */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";
import { mailers } from "@/lib/email";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return NextResponse.json({ error: "Sign in to message a leader." }, { status: 401 });
  let db;
  try {
    db = requireDb();
  } catch {
    return NextResponse.json({ error: "DATABASE_URL is not configured" }, { status: 501 });
  }
  const form = await req.formData();
  const outingId = String(form.get("outing_id") ?? "");
  const body = String(form.get("body") ?? "").trim();
  if (!outingId || !body) return NextResponse.json({ error: "Missing outing or message." }, { status: 400 });

  const orows = await db`SELECT * FROM outings WHERE id = ${outingId} LIMIT 1`;
  const outing = (orows as any[])[0];
  if (!outing) return NextResponse.json({ error: "Outing not found." }, { status: 404 });
  const srows = await db`
    SELECT 1 FROM signups WHERE outing_id = ${outingId} AND member_id = ${user.id} AND status = 'confirmed' LIMIT 1
  `;
  if ((srows as unknown[]).length === 0) {
    return NextResponse.json({ error: "Only members signed up for the outing can message its leader." }, { status: 403 });
  }
  const lrows = await db`SELECT email, first_name FROM members WHERE id = ${outing.leader_id} LIMIT 1`;
  const leader = (lrows as { email: string; first_name: string }[])[0];
  const mrows = await db`SELECT first_name, last_name FROM members WHERE id = ${user.id} LIMIT 1`;
  const sender = (mrows as { first_name: string; last_name: string }[])[0];
  await db`
    INSERT INTO messages (outing_id, sender_id, recipient_id, body)
    VALUES (${outingId}, ${user.id}, ${outing.leader_id}, ${body})
  `;
  if (leader) {
    await mailers.memberMessage(leader.email, outing.title, `${sender?.first_name ?? "A member"} ${sender?.last_name ?? ""}`.trim());
  }
  return NextResponse.redirect(new URL(`/outings/${outingId}?messaged=1`, req.url), 303);
}
