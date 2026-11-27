/**
 * POST /api/outings/[id]/broadcast — leader sends a message to all members
 * signed up for one of their outings (spec 4). Shown on the site and emailed.
 */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";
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
    return NextResponse.json({ error: "Only the outing's leader can broadcast to its sign-ups" }, { status: 403 });
  }
  const form = await req.formData();
  const body = String(form.get("body") ?? "").trim();
  if (!body) return NextResponse.redirect(new URL("/leader", req.url));

  const inserted = await db`
    INSERT INTO messages (outing_id, sender_id, recipient_id, body)
    VALUES (${id}, ${user.id}, NULL, ${body}) RETURNING id
  `;
  const messageId = (inserted as { id: string }[])[0].id;
  const recipients = await db`
    SELECT m.id, m.email FROM signups s JOIN members m ON m.id = s.member_id
    WHERE s.outing_id = ${id} AND s.status = 'confirmed'
  `;
  for (const r of recipients as { id: string; email: string }[]) {
    await db`INSERT INTO message_recipients (message_id, member_id) VALUES (${messageId}, ${r.id})`;
    await mailers.broadcast(r.email, outing.title, body);
  }
  return NextResponse.redirect(new URL("/leader?broadcast=1", req.url), 303);
}
