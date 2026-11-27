/**
 * POST /api/outings/[id]/check-in — self check-in (QR / button) and leader
 * check-in (spec 5B).
 * - Window: 30 minutes before to 5 minutes after the start (self check-in).
 * - Leader check-in bypasses the window (dead phone, no signal, late arrival)
 *   and is logged in checkin_overrides.
 * - Requires a signed, current waiver; no walk-ups (must be a confirmed signup).
 */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getCurrentUser().catch(() => null);
  if (!user) return NextResponse.json({ error: "Sign in to check in." }, { status: 401 });
  let db;
  try {
    db = requireDb();
  } catch {
    return NextResponse.json({ error: "DATABASE_URL is not configured" }, { status: 501 });
  }
  // Accept JSON (CheckInPanel) or form posts (leader roster buttons).
  const search = req.nextUrl.searchParams;
  const contentType = req.headers.get("content-type") ?? "";
  const body: Record<string, string> = {};
  try {
    if (contentType.includes("application/json")) {
      Object.assign(body, await req.json());
    } else if (
      contentType.includes("multipart/form-data") ||
      contentType.includes("application/x-www-form-urlencoded")
    ) {
      const form = await req.formData();
      form.forEach((v, k) => {
        body[k] = String(v);
      });
    }
  } catch {
    // fall through with whatever parsed
  }
  const method =
    body.method || (search.get("leader") === "1" ? "leader" : undefined);
  const token = body.token || search.get("token") || undefined;
  if (!token || (method !== "qr" && method !== "button" && method !== "leader")) {
    return NextResponse.json({ error: "Invalid check-in request." }, { status: 400 });
  }

  const orows = await db`SELECT * FROM outings WHERE id = ${id} LIMIT 1`;
  const outing = (orows as any[])[0];
  if (!outing) return NextResponse.json({ error: "Outing not found." }, { status: 404 });
  if (outing.checkin_token !== token) {
    return NextResponse.json({ error: "This check-in link is not valid for that outing." }, { status: 403 });
  }

  const isLeaderCall = method === "leader";
  let targetMemberId = user.id;
  if (isLeaderCall) {
    const roleRows = await db`SELECT role FROM members WHERE id = ${user.id} LIMIT 1`;
    const role = (roleRows as { role: string }[])[0]?.role;
    if (outing.leader_id !== user.id && role !== "admin") {
      return NextResponse.json({ error: "Only the outing's leader can check people in." }, { status: 403 });
    }
    const memberFromRequest = body.member_id || search.get("member") || "";
    if (!memberFromRequest) {
      return NextResponse.json({ error: "member_id is required for leader check-in." }, { status: 400 });
    }
    targetMemberId = memberFromRequest;
  } else {
    // Self check-in window: 30 min before to 5 min after the start.
    const now = Date.now();
    const start = new Date(outing.starts_at).getTime();
    if (now < start - 30 * 60 * 1000 || now > start + 5 * 60 * 1000) {
      return NextResponse.json(
        { error: "Check-in opens 30 minutes before the start and closes 5 minutes after it." },
        { status: 403 },
      );
    }
  }

  // Waiver must be signed and current.
  const mrows = await db`
    SELECT waiver_accepted_at, waiver_version FROM members WHERE id = ${targetMemberId} LIMIT 1
  `;
  const member = (mrows as any[])[0];
  if (!member?.waiver_accepted_at) {
    return NextResponse.json(
      { error: "Check-in requires a signed waiver. Sign it in My account first." },
      { status: 403 },
    );
  }
  const currentWaiver = await db`
    SELECT version FROM waiver_versions ORDER BY created_at DESC LIMIT 1
  `;
  const latest = (currentWaiver as { version: string }[])[0]?.version;
  if (latest && member.waiver_version && member.waiver_version !== latest) {
    return NextResponse.json(
      { error: "The waiver has been updated. Please sign the current version in My account." },
      { status: 403 },
    );
  }

  const srows = await db`
    SELECT id, checked_in_at FROM signups
    WHERE outing_id = ${id} AND member_id = ${targetMemberId} AND status = 'confirmed' LIMIT 1
  `;
  const signup = (srows as any[])[0];
  if (!signup) {
    return NextResponse.json(
      { error: "Only members signed up for this outing can check in. No walk-ups." },
      { status: 403 },
    );
  }
  if (signup.checked_in_at) return NextResponse.json({ ok: true, already: true });

  await db`
    UPDATE signups SET checked_in_at = NOW(), checkin_method = ${method}
    WHERE id = ${signup.id}
  `;
  if (isLeaderCall) {
    await db`
      INSERT INTO checkin_overrides (outing_id, member_id, action, performed_by)
      VALUES (${id}, ${targetMemberId}, 'check_in', ${user.id})
    `;
  }
  // Leader roster buttons post as a form; send them back to the dashboard.
  const contentType2 = req.headers.get("content-type") ?? "";
  if (contentType2.includes("multipart/form-data") || contentType2.includes("application/x-www-form-urlencoded")) {
    return NextResponse.redirect(new URL("/leader?checkedin=1", req.url), 303);
  }
  return NextResponse.json({ ok: true });
}
