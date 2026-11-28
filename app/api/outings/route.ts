/**
 * POST /api/outings — leader creates an outing (spec sections 2, 5).
 * Capacity is the leader-configured attendee limit. Photo upload is
 * optional; a default image is used when none is uploaded.
 */
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";
import { saveUpload } from "@/lib/storage";
import { parseClubDateTime } from "@/lib/time";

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
  const role = (roleRows as { role: string }[])[0]?.role;
  if (role !== "leader" && role !== "admin") {
    return NextResponse.json({ error: "Only approved leaders can post outings" }, { status: 403 });
  }

  const form = await req.formData();
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const title = get("title");
  const startsAt = get("starts_at");
  const meetingPlace = get("meeting_place");
  const state = get("state") || "PA";
  const county = get("county");
  const capacity = Math.max(1, parseInt(get("capacity") || "12", 10) || 12);
  if (!title || !startsAt || !meetingPlace || !county) {
    return NextResponse.json({ error: "Title, date, meeting place and county are required" }, { status: 400 });
  }

  const startsAtUtc = parseClubDateTime(startsAt);
  if (!startsAtUtc) {
    return NextResponse.json({ error: "Date and start time are not valid" }, { status: 400 });
  }

  let photoUrl: string | null = null;
  const photo = form.get("photo");
  if (photo instanceof File && photo.size > 0) {
    const stored = await saveUpload(photo, "photos");
    photoUrl = stored?.url ?? null;
  }

  const result = await db`
    INSERT INTO outings
      (leader_id, type, title, description, starts_at, meeting_place, state, county,
       checkin_token, distance_miles, elevation_ft, difficulty, terrain, pace, gear,
       capacity, cancel_cutoff_hours, photo_url, status)
    VALUES
      (${user.id}, ${get("type") || "hike"}, ${title}, ${get("description") || null},
       ${startsAtUtc.toISOString()}, ${meetingPlace}, ${state}, ${county},
       ${randomUUID()},
       ${get("distance_miles") ? parseFloat(get("distance_miles")) : null},
       ${get("elevation_ft") ? parseInt(get("elevation_ft"), 10) : null},
       ${get("difficulty") || "moderate"}, ${get("terrain") || null},
       ${get("pace") || null}, ${get("gear") || null},
       ${capacity},
       ${get("cancel_cutoff_hours") ? parseInt(get("cancel_cutoff_hours"), 10) : 2},
       ${photoUrl}, 'published')
    RETURNING id
  `;
  const id = (result as { id: string }[])[0].id;
  return NextResponse.redirect(new URL(`/outings/${id}`, req.url), 303);
}
