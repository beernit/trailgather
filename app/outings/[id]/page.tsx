import RouteMapLazy from "@/components/RouteMapLazy";
import Link from "next/link";
import ElevationProfile from "@/components/ElevationProfile";
import { getDb, isDbConfigured } from "@/lib/db";
import { getCurrentUser, isAuthConfigured } from "@/lib/auth";
import { DEMO_OUTINGS } from "@/lib/demo";
import { DIFFICULTY_TOOLTIPS } from "@/lib/types";
import type { Outing, RouteInfo, Signup } from "@/lib/types";
import { formatClubDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

function mapsLinks(meetingPlace: string, lat: number | null, lng: number | null) {
  const query = lat != null && lng != null ? `${lat},${lng}` : meetingPlace;
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`,
    apple: `https://maps.apple.com/?daddr=${encodeURIComponent(query)}`,
  };
}

export default async function OutingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  let outing: Outing | null = DEMO_OUTINGS.find((o) => o.id === id) ?? null;
  let route: RouteInfo | null = null;
  let confirmedCount = 0;
  let demo = true;
  let isSignedUp = false;
  let isMember = false;
  let roster: Signup[] = [];
  let userId: string | null = null;

  if (isAuthConfigured()) {
    const user = await getCurrentUser().catch(() => null);
    userId = user?.id ?? null;
  }

  if (isDbConfigured()) {
    try {
      const db = getDb();
      const rows = await db`SELECT * FROM outings WHERE id = ${id} LIMIT 1`;
      outing = (rows as Outing[])[0] ?? null;
      demo = false;
      if (outing) {
        const routeRows = await db`SELECT * FROM routes WHERE outing_id = ${id} LIMIT 1`;
        route = (routeRows as RouteInfo[])[0] ?? null;
        const countRows = await db`
          SELECT COUNT(*)::int AS n FROM signups
          WHERE outing_id = ${id} AND status IN ('confirmed', 'offered')
        `;
        confirmedCount = (countRows as { n: number }[])[0]?.n ?? 0;
        if (userId) {
          const me = await db`
            SELECT status FROM signups
            WHERE outing_id = ${id} AND member_id = ${userId} LIMIT 1
          `;
          isSignedUp = (me as { status: string }[])[0]?.status === "confirmed";
          const mrows = await db`
            SELECT status FROM members WHERE id = ${userId} LIMIT 1
          `;
          const st = (mrows as { status: string }[])[0]?.status;
          isMember = st === "active" || st === "grace";
          if (isSignedUp) {
            const rrows = await db`
              SELECT s.id, s.member_id, s.status, s.checked_in_at, s.checkin_method,
                     m.first_name || ' ' || m.last_name AS member_name,
                     COALESCE(m.waiver_version = (SELECT version FROM waiver_versions ORDER BY created_at DESC LIMIT 1), false) AS waiver_signed
              FROM signups s JOIN members m ON m.id = s.member_id
              WHERE s.outing_id = ${id} AND s.status = 'confirmed'
              ORDER BY m.first_name
            `;
            roster = rrows as Signup[];
          }
        }
      }
    } catch (err) {
      console.error("[outing] failed to load:", err);
    }
  }

  if (!outing) {
    return (
      <>
        <h1>Outing not found</h1>
        <p><Link href="/outings">Back to outings</Link></p>
      </>
    );
  }

  const spotsLeft = Math.max(0, outing.capacity - confirmedCount);
  const when = formatClubDateTime(outing.starts_at, {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const links = mapsLinks(outing.meeting_place, outing.meeting_lat, outing.meeting_lng);
  const coords = route?.geometry?.coordinates ?? [];
  const isTrialNotice = !isMember && !isSignedUp;

  return (
    <>
      {demo && (
        <div className="notice amber">Demo data — connect Neon (DATABASE_URL) to show live outings.</div>
      )}
      {query.signedup === "1" && (
        <div className="notice ok">You&apos;re signed up! A confirmation email is on its way.</div>
      )}
      {query.trial === "1" && (
        <div className="notice ok">Trial outing used — welcome! Join the club to sign up for more.</div>
      )}
      {query.error && (
        <div className="notice danger">{decodeURIComponent(query.error)}</div>
      )}

      <h1>{outing.title}</h1>
      <p className="muted">
        {when} · {outing.county} County, {outing.state} ·{" "}
        {outing.type === "hike" ? "🥾 Hike" : "🚲 Bike"} · led by{" "}
        {outing.leader_id === "demo" ? "Demo Leader" : outing.leader_id}
      </p>

      {outing.photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={outing.photo_url} alt={outing.title} style={{ borderRadius: 12, maxHeight: 320, width: "100%", objectFit: "cover" }} />
      ) : (
        <div
          style={{
            borderRadius: 12,
            background: outing.type === "hike" ? "#dceadb" : "#dae5f3",
            padding: "48px 16px",
            textAlign: "center",
            fontSize: "3rem",
          }}
          aria-label="Default outing image"
        >
          {outing.type === "hike" ? "🥾" : "🚲"}
          <p className="small muted" style={{ fontSize: "0.9rem" }}>Default {outing.type} image — the leader can upload a photo.</p>
        </div>
      )}

      <div className="grid cols-2" style={{ marginTop: 16 }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Details</h3>
          <p>
            <span className="tag" title={DIFFICULTY_TOOLTIPS[outing.difficulty]}>{outing.difficulty}</span>
            {outing.distance_miles != null && <span className="tag">{outing.distance_miles} mi</span>}
            {outing.elevation_ft != null && <span className="tag">{outing.elevation_ft} ft climb</span>}
            {outing.pace && <span className="tag">Pace: {outing.pace}</span>}
            {outing.terrain && <span className="tag">{outing.terrain}</span>}
          </p>
          {outing.description && <p>{outing.description}</p>}
          {outing.gear && <p><strong>Required gear:</strong> {outing.gear}</p>}
          <p><strong>Meeting place:</strong> {isMember || isSignedUp ? outing.meeting_place : "Join or sign up to see the meeting place."}</p>
          {(isMember || isSignedUp) && (
            <p>
              <a href={links.google} target="_blank" rel="noreferrer">Directions in Google Maps</a>
              {" · "}
              <a href={links.apple} target="_blank" rel="noreferrer">Apple Maps</a>
            </p>
          )}
          <p><strong>Spots left:</strong> {spotsLeft} of {outing.capacity}</p>
          <p className="small muted">
            Cancel up to 2 hours before the start{outing.cancel_cutoff_hours && outing.cancel_cutoff_hours > 2 ? ` (leader set ${outing.cancel_cutoff_hours} hours)` : ""} — later than that counts as a no-show.
          </p>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Sign up</h3>
          {isTrialNotice && (
            <p className="notice amber" style={{ marginBottom: 12 }}>
              This will use your one free trial outing. After this you must join to attend more.
            </p>
          )}
          {isSignedUp ? (
            <>
              <form method="post" action={`/api/outings/${outing.id}/cancel`}>
                <p style={{ color: "var(--ok)", fontWeight: 600 }}>✓ You&apos;re signed up for this outing.</p>
                <button className="btn danger" type="submit">Cancel my sign-up</button>
              </form>
              <form method="post" action="/api/messages" style={{ marginTop: 16 }}>
                <input type="hidden" name="outing_id" value={outing.id} />
                <label htmlFor="msg-body">Message the leader (private)</label>
                <textarea id="msg-body" name="body" rows={2} required placeholder="Question for the leader…" />
                <button className="btn secondary" type="submit">Send message</button>
              </form>
            </>
          ) : spotsLeft > 0 ? (
            <form method="post" action={`/api/outings/${outing.id}/signup`}>
              <button className="btn" type="submit">Sign up for this outing</button>
              <p className="small muted">Free for members. Non-members: this uses your one free trial outing (account + waiver required).</p>
            </form>
          ) : (
            <form method="post" action={`/api/outings/${outing.id}/signup`}>
              <p>This outing is full.</p>
              <button className="btn secondary" type="submit" name="waitlist" value="1">Join the waitlist</button>
              <p className="small muted">If a spot opens, you&apos;ll be emailed and have 24 hours (or until the outing starts) to claim it.</p>
            </form>
          )}
          <p className="small">
            <Link href={`/check-in?outing=${outing.id}`}>Check-in page</Link>
            {" · "}
            <a href="#report">Report a problem</a>
          </p>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Route</h3>
        {coords.length > 0 ? (
          <>
            <RouteMapLazy coordinates={coords} />
            <ElevationProfile coordinates={coords} />
            <p className="small muted">
              {route?.distance_miles != null && `${route.distance_miles} mi · `}
              {route?.elevation_ft != null && `${route.elevation_ft} ft climb · `}
              {route?.duration_minutes != null && `${route.duration_minutes} min · `}
              {route?.avg_speed_mph != null && `avg ${route.avg_speed_mph} mph`}
              {isSignedUp && route?.file_url && (
                <> · <a href={route.file_url}>Download GPX</a></>
              )}
              {route?.source_url && (
                <> · <a href={route.source_url} target="_blank" rel="noreferrer">View on {route.source ?? "external site"}</a></>
              )}
            </p>
          </>
        ) : route?.source_url ? (
          <p>
            This route can&apos;t be displayed on the site.{" "}
            <a href={route.source_url} target="_blank" rel="noreferrer">View it on {route.source ?? "the external site"} →</a>
          </p>
        ) : (
          <p className="muted">No route file attached yet. The leader can upload a GPX, TCX, or FIT file from the Leader dashboard.</p>
        )}
      </div>

      {isSignedUp && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Who&apos;s coming</h3>
          <p className="small muted">Names and badges are visible only to fellow sign-ups.</p>
          {roster.length > 0 ? (
            <table>
              <thead><tr><th>Member</th><th>Badges</th></tr></thead>
              <tbody>
                {roster.map((s) => (
                  <tr key={s.id}>
                    <td>{s.member_name}</td>
                    <td>{(s.badges ?? []).map((b) => <span key={b} className="badge">{b}</span>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">Roster unavailable.</p>
          )}
        </div>
      )}

      <div className="card" id="report">
        <h3 style={{ marginTop: 0 }}>Report a problem</h3>
        <p className="small muted">Something wrong with this outing? It goes only to admins.</p>
        <form method="post" action="/api/report-problem">
          <input type="hidden" name="outing_id" value={outing.id} />
          <label htmlFor="report-body">What&apos;s the problem?</label>
          <textarea id="report-body" name="body" rows={3} required placeholder="e.g. The meeting place address looks wrong." />
          <button className="btn secondary" type="submit">Send to admins</button>
        </form>
      </div>
    </>
  );
}
