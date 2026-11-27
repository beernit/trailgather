/** POST /api/admin/promote — admin promotes any member to leader at any time. */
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
    return NextResponse.json({ error: "Only admins can promote leaders" }, { status: 403 });
  }
  const form = await req.formData();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  await db`UPDATE members SET role = 'leader' WHERE lower(email) = ${email}`;
  return NextResponse.redirect(new URL("/admin?promoted=1", req.url), 303);
}
