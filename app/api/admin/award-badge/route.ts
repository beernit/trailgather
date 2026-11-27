/** POST /api/admin/award-badge — admin awards a special badge to a member. */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";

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
    return NextResponse.json({ error: "Only admins can award badges" }, { status: 403 });
  }
  const form = await req.formData();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const badgeName = String(form.get("badge") ?? "").trim();
  if (!email || !badgeName) return NextResponse.redirect(new URL("/admin", req.url));
  const mrows = await db`SELECT id FROM members WHERE lower(email) = ${email} LIMIT 1`;
  const memberId = (mrows as { id: string }[])[0]?.id;
  if (!memberId) return NextResponse.redirect(new URL("/admin", req.url));
  const brows = await db`
    INSERT INTO badges (name, description, icon, criteria)
    VALUES (${badgeName}, 'Special badge awarded by an admin.', '🏅', '{"kind":"admin_awarded"}'::jsonb)
    ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
    RETURNING id
  `;
  const badgeId = (brows as { id: string }[])[0].id;
  await db`
    INSERT INTO member_badges (member_id, badge_id, awarded_at, awarded_by)
    VALUES (${memberId}, ${badgeId}, NOW(), ${user.id})
    ON CONFLICT (member_id, badge_id) DO NOTHING
  `;
  return NextResponse.redirect(new URL("/admin?badged=1", req.url), 303);
}
