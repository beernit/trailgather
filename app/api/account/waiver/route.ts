/** POST /api/account/waiver — sign the current waiver and confirm age (spec 7). */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";
import { currentWaiver } from "@/lib/waiver";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return NextResponse.redirect(new URL("/sign-in", req.url), 303);
  let db;
  try {
    db = requireDb();
  } catch {
    return NextResponse.json({ error: "DATABASE_URL is not configured" }, { status: 501 });
  }
  const back = (query: string) => NextResponse.redirect(new URL(`/account?${query}`, req.url), 303);
  const fail = (message: string) => back(`error=${encodeURIComponent(message)}`);

  const form = await req.formData();
  if (form.get("adult") !== "yes" || form.get("agree") !== "yes") {
    return fail("Tick both boxes to sign the waiver.");
  }
  const waiver = await currentWaiver(db);
  if (!waiver) return fail("The club has not published its waiver yet.");
  // Refuse if the text changed after the page was shown.
  if (form.get("version") !== waiver.version) {
    return fail("The waiver changed. Please read the new version and sign again.");
  }
  const updated = await db`
    UPDATE members
    SET waiver_accepted_at = NOW(), waiver_version = ${waiver.version},
        is_adult_confirmed_at = COALESCE(is_adult_confirmed_at, NOW())
    WHERE id = ${user.id}
    RETURNING id
  `;
  if (updated.length === 0) return fail("Save your details on the Join page first.");
  return back("signed=1");
}
