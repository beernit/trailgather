/**
 * POST /api/account/profile — create or update the member profile.
 * Required on signup (first paid membership or free trial outing): first and
 * last name, address, telephone, emergency contact. Updatable later.
 */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";

function slugifyUsername(email: string): string {
  return email.split("@")[0].toLowerCase().replace(/[^a-z0-9._-]/g, "_").slice(0, 30) || "member";
}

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
  const get = (k: string) => String(form.get(k) ?? "").trim() || null;
  const existing = await db`SELECT id FROM members WHERE id = ${user.id} LIMIT 1`;
  if ((existing as unknown[]).length === 0) {
    // First profile save: create the member record (status no_membership_yet).
    let username = slugifyUsername(user.email ?? "member");
    const clash = await db`SELECT 1 FROM members WHERE username = ${username} LIMIT 1`;
    if ((clash as unknown[]).length > 0) username = `${username}-${Math.floor(Math.random() * 900 + 100)}`;
    await db`
      INSERT INTO members
        (id, username, first_name, last_name, email, address, telephone,
         emergency_name, emergency_phone, role, status)
      VALUES
        (${user.id}, ${username}, ${get("first_name") ?? ""}, ${get("last_name") ?? ""},
         ${user.email ?? ""}, ${get("address")}, ${get("telephone")},
         ${get("emergency_name")}, ${get("emergency_phone")}, 'member', 'no_membership_yet')
    `;
  } else {
    await db`
      UPDATE members SET
        first_name = COALESCE(${get("first_name")}, first_name),
        last_name = COALESCE(${get("last_name")}, last_name),
        address = COALESCE(${get("address")}, address),
        telephone = COALESCE(${get("telephone")}, telephone),
        emergency_name = COALESCE(${get("emergency_name")}, emergency_name),
        emergency_phone = COALESCE(${get("emergency_phone")}, emergency_phone)
      WHERE id = ${user.id}
    `;
  }
  return NextResponse.redirect(new URL("/account?saved=1", req.url), 303);
}
