/** POST /api/report-problem — "Report a problem" link on outing pages (admins only). */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";
import { sendEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  let db;
  try {
    db = requireDb();
  } catch {
    return NextResponse.json({ error: "DATABASE_URL is not configured" }, { status: 501 });
  }
  const form = await req.formData();
  const outingId = String(form.get("outing_id") ?? "");
  const body = String(form.get("body") ?? "").trim();
  if (!outingId || !body) return NextResponse.redirect(new URL("/outings", req.url));
  const user = await getCurrentUser().catch(() => null);
  const orows = await db`SELECT title FROM outings WHERE id = ${outingId} LIMIT 1`;
  const title = (orows as { title: string }[])[0]?.title ?? outingId;
  const admins = await db`SELECT email FROM members WHERE role = 'admin'`;
  for (const a of admins as { email: string }[]) {
    await sendEmail({
      to: a.email,
      subject: `Problem reported on outing: ${title}`,
      html: `<p>Reported by ${user?.email ?? "a visitor"} on <strong>${title}</strong>:</p><p>${body.replace(/</g, "&lt;")}</p>`,
    });
  }
  return NextResponse.redirect(new URL(`/outings/${outingId}?reported=1`, req.url), 303);
}
