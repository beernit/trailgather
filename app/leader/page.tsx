import Link from "next/link";
import RosterTable from "@/components/RosterTable";
import { getCurrentUser, isAuthConfigured } from "@/lib/auth";
import { getDb, isDbConfigured } from "@/lib/db";
import { SERVICE_AREA } from "@/lib/types";
import type { Signup } from "@/lib/types";
import { formatClubDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function LeaderPage() {
  if (!isAuthConfigured()) {
    return (
      <>
        <h1>Leader dashboard</h1>
        <div className="notice amber">Sign-in is not configured yet. Set the Neon Auth keys (see README).</div>
      </>
    );
  }
  const user = await getCurrentUser().catch(() => null);
  if (!user) {
    return (
      <>
        <h1>Leader dashboard</h1>
        <p><a className="btn" href="/sign-in">Sign in</a></p>
      </>
    );
  }

  let outings: any[] = [];
  let rosters: Record<string, Signup[]> = {};
  let isLeader = false;
  if (isDbConfigured()) {
    try {
      const db = getDb();
      const mrows = await db`SELECT role FROM members WHERE id = ${user.id} LIMIT 1`;
      const role = (mrows as { role: string }[])[0]?.role;
      isLeader = role === "leader" || role === "admin";
      if (isLeader) {
        const orows = await db`
          SELECT * FROM outings WHERE leader_id = ${user.id}
          ORDER BY starts_at DESC LIMIT 20
        `;
        outings = orows as any[];
        for (const o of outings) {
          const rrows = await db`
            SELECT s.id, s.member_id, s.status, s.checked_in_at, s.checkin_method,
                   m.first_name || ' ' || m.last_name AS member_name,
                   COALESCE(m.waiver_version = (SELECT version FROM waiver_versions ORDER BY created_at DESC LIMIT 1), false) AS waiver_signed
            FROM signups s JOIN members m ON m.id = s.member_id
            WHERE s.outing_id = ${o.id} AND s.status = 'confirmed'
            ORDER BY m.first_name
          `;
          rosters[o.id] = rrows as Signup[];
        }
      }
    } catch (err) {
      console.error("[leader] failed to load:", err);
    }
  }

  if (!isLeader) {
    return (
      <>
        <h1>Leader dashboard</h1>
        <div className="notice amber">
          Only approved leaders can post outings. Apply from{" "}
          <Link href="/account">My account</Link> — you need to have attended at least 2 outings first.
        </div>
      </>
    );
  }

  const counties = [...(SERVICE_AREA.PA ?? []), ...(SERVICE_AREA.NJ ?? [])].sort();

  return (
    <>
      <h1>Leader dashboard</h1>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Post a new outing</h2>
        <form method="post" action="/api/outings" encType="multipart/form-data">
          <label htmlFor="title">Title</label>
          <input id="title" name="title" required />
          <label htmlFor="description">Description</label>
          <textarea id="description" name="description" rows={3} required />
          <div className="grid cols-2">
            <div>
              <label htmlFor="type">Type</label>
              <select id="type" name="type"><option value="hike">Hike</option><option value="bike">Bike</option></select>
            </div>
            <div>
              <label htmlFor="starts_at">Date and start time</label>
              <input id="starts_at" name="starts_at" type="datetime-local" required />
            </div>
          </div>
          <label htmlFor="meeting_place">Meeting place <span className="hint">(full street address, or a clear landmark plus coordinates)</span></label>
          <input id="meeting_place" name="meeting_place" required />
          <div className="grid cols-2">
            <div>
              <label htmlFor="state">State</label>
              <select id="state" name="state"><option value="PA">Pennsylvania</option><option value="NJ">New Jersey</option></select>
            </div>
            <div>
              <label htmlFor="county">County</label>
              <select id="county" name="county">{counties.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            </div>
          </div>
          <div className="grid cols-2">
            <div>
              <label htmlFor="distance_miles">Distance (miles)</label>
              <input id="distance_miles" name="distance_miles" type="number" step="0.1" min="0" />
            </div>
            <div>
              <label htmlFor="elevation_ft">Elevation gain (ft)</label>
              <input id="elevation_ft" name="elevation_ft" type="number" min="0" />
            </div>
          </div>
          <label htmlFor="difficulty">Difficulty <span className="hint">(Easy: mostly flat, under 4 mi · Moderate: 4–8 mi, steady climbs · Hard: 8+ mi or steep)</span></label>
          <select id="difficulty" name="difficulty" defaultValue="moderate">
            <option value="easy">Easy</option>
            <option value="moderate">Moderate</option>
            <option value="hard">Hard</option>
          </select>
          <label htmlFor="capacity">Capacity (attendee limit)</label>
          <input id="capacity" name="capacity" type="number" min="1" required defaultValue={12} />
          <label htmlFor="terrain">Terrain</label>
          <input id="terrain" name="terrain" placeholder="e.g. trail notes, or road / gravel / mountain" />
          <label htmlFor="pace">Expected pace</label>
          <input id="pace" name="pace" placeholder="e.g. 12 mph, leisurely (bikes) — optional for hikes" />
          <label htmlFor="gear">Required gear</label>
          <input id="gear" name="gear" placeholder="e.g. helmet, spare tube" />
          <label htmlFor="cancel_cutoff_hours">Cancellation cut-off (hours before start) <span className="hint">(default 2; set longer if you need more notice)</span></label>
          <input id="cancel_cutoff_hours" name="cancel_cutoff_hours" type="number" min="2" defaultValue={2} />
          <label htmlFor="photo">Photo identifying the outing <span className="hint">(a default image is used if you don&apos;t upload one)</span></label>
          <input id="photo" name="photo" type="file" accept="image/*" />
          <button className="btn" type="submit">Post outing</button>
        </form>
      </div>

      <h2>My outings</h2>
      {outings.length === 0 && <p className="muted">No outings yet — post your first one above.</p>}
      {outings.map((o) => {
        const roster = rosters[o.id] ?? [];
        const checkedIn = roster.filter((s) => s.checked_in_at).length;
        return (
          <div className="card" key={o.id}>
            <h3 style={{ marginTop: 0 }}>
              <Link href={`/outings/${o.id}`}>{o.title}</Link>{" "}
              <span className="muted small">
                {formatClubDateTime(o.starts_at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
              </span>
            </h3>
            <p className="small">
              {checkedIn} of {roster.length} checked in ·{" "}
              <Link href={`/check-in?outing=${o.id}&token=${o.checkin_token}`}>Open check-in / QR</Link>
            </p>
            <RosterTable signups={roster} outingId={o.id} leaderControls checkinToken={o.checkin_token} />
            <div className="grid cols-2" style={{ marginTop: 12 }}>
              <form method="post" action={`/api/outings/${o.id}/broadcast`}>
                <label htmlFor={`bc-${o.id}`}>Broadcast to all sign-ups</label>
                <textarea id={`bc-${o.id}`} name="body" rows={2} required placeholder="e.g. Start moved to 9:30 — parking lot is icy." />
                <button className="btn secondary" type="submit">Send broadcast</button>
              </form>
              <form method="post" action="/api/routes/upload" encType="multipart/form-data">
                <input type="hidden" name="outing_id" value={o.id} />
                <label htmlFor={`route-${o.id}`}>Route file (GPX / TCX / FIT)</label>
                <input id={`route-${o.id}`} name="file" type="file" accept=".gpx,.tcx,.fit" required />
                <label htmlFor={`source-${o.id}`}>Or link to the route (Strava / Ride with GPS / AllTrails)</label>
                <input id={`source-${o.id}`} name="source_url" type="url" placeholder="https://…" />
                <button className="btn secondary" type="submit">Upload route</button>
              </form>
            </div>
            <form method="post" action={`/api/outings/${o.id}/finalize`} style={{ marginTop: 12 }}>
              <button className="btn secondary" type="submit">Mark attendance final</button>
              <span className="small muted"> No-shows are counted only after you mark attendance final.</span>
            </form>
          </div>
        );
      })}
    </>
  );
}
