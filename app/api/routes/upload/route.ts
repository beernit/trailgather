/**
 * POST /api/routes/upload — leader attaches a route to an outing (spec 5A).
 * Accepts a GPX / TCX / FIT file (parsed server-side; as much info as
 * possible is extracted) and/or a link to the route on an external site
 * (Strava, Ride with GPS, AllTrails). A simplified GeoJSON geometry is stored.
 */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireDb } from "@/lib/db";
import { parseRouteFile, kindFromFilename } from "@/lib/route-parse";
import { saveUpload } from "@/lib/storage";

function sourceFromUrl(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host.includes("strava")) return "Strava";
    if (host.includes("ridewithgps")) return "Ride with GPS";
    if (host.includes("alltrails")) return "AllTrails";
    if (host.includes("garmin")) return "Garmin";
    return host;
  } catch {
    return "External site";
  }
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
  const outingId = String(form.get("outing_id") ?? "");
  const sourceUrl = String(form.get("source_url") ?? "").trim() || null;
  const orows = await db`SELECT * FROM outings WHERE id = ${outingId} LIMIT 1`;
  const outing = (orows as any[])[0];
  if (!outing) return NextResponse.json({ error: "Outing not found" }, { status: 404 });
  const roleRows = await db`SELECT role FROM members WHERE id = ${user.id} LIMIT 1`;
  const role = (roleRows as { role: string }[])[0]?.role;
  if (outing.leader_id !== user.id && role !== "admin") {
    return NextResponse.json({ error: "Only the outing's leader can attach a route" }, { status: 403 });
  }

  const file = form.get("file");
  if (file instanceof File && file.size > 0) {
    const kind = kindFromFilename(file.name);
    if (!kind) {
      return NextResponse.redirect(
        new URL(`/outings/${outingId}?error=${encodeURIComponent("Route file must be .gpx, .tcx or .fit")}`, req.url),
      );
    }
    const buf = Buffer.from(await file.arrayBuffer());
    let parsed;
    try {
      parsed = await parseRouteFile(buf, kind);
    } catch (err: any) {
      return NextResponse.redirect(
        new URL(`/outings/${outingId}?error=${encodeURIComponent("Could not parse that route file: " + err.message)}`, req.url),
      );
    }
    const stored = await saveUpload(file, "routes");
    await db`
      INSERT INTO routes
        (outing_id, source, source_url, file_url, file_type, geometry,
         distance_miles, elevation_ft, elevation_loss_ft, duration_minutes, avg_speed_mph,
         rights_confirmed_at)
      VALUES
        (${outingId}, ${"upload"}, ${sourceUrl}, ${stored?.url ?? null}, ${kind},
         ${JSON.stringify(parsed.geometry)}::jsonb,
         ${parsed.distance_miles}, ${parsed.elevation_ft}, ${parsed.elevation_loss_ft},
         ${parsed.duration_minutes}, ${parsed.avg_speed_mph}, NOW())
      ON CONFLICT (outing_id) DO UPDATE SET
        source = EXCLUDED.source, source_url = EXCLUDED.source_url,
        file_url = EXCLUDED.file_url, file_type = EXCLUDED.file_type,
        geometry = EXCLUDED.geometry, distance_miles = EXCLUDED.distance_miles,
        elevation_ft = EXCLUDED.elevation_ft, elevation_loss_ft = EXCLUDED.elevation_loss_ft,
        duration_minutes = EXCLUDED.duration_minutes, avg_speed_mph = EXCLUDED.avg_speed_mph,
        rights_confirmed_at = NOW()
    `;
    // Fill the outing's headline numbers from the file (leader can correct them).
    await db`
      UPDATE outings SET distance_miles = ${parsed.distance_miles}, elevation_ft = ${parsed.elevation_ft}
      WHERE id = ${outingId}
    `;
    return NextResponse.redirect(new URL(`/outings/${outingId}`, req.url), 303);
  }

  if (sourceUrl) {
    await db`
      INSERT INTO routes (outing_id, source, source_url, rights_confirmed_at)
      VALUES (${outingId}, ${sourceFromUrl(sourceUrl)}, ${sourceUrl}, NOW())
      ON CONFLICT (outing_id) DO UPDATE SET
        source = EXCLUDED.source, source_url = EXCLUDED.source_url,
        rights_confirmed_at = NOW()
    `;
    return NextResponse.redirect(new URL(`/outings/${outingId}`, req.url), 303);
  }

  return NextResponse.redirect(
    new URL(`/outings/${outingId}?error=${encodeURIComponent("Attach a route file or a link.")}`, req.url),
  );
}
