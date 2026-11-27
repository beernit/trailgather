import Link from "next/link";
import OutingCard from "@/components/OutingCard";
import { getDb, isDbConfigured } from "@/lib/db";
import type { Outing } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Demo outings shown when Neon is not configured yet (clearly marked). */
const DEMO_OUTINGS: Outing[] = [
  {
    id: "demo-1",
    leader_id: "demo",
    type: "hike",
    title: "Wissahickon Gorge Loop",
    description: "Classic Philadelphia gorge hike along Forbidden Drive and the ridge trails.",
    starts_at: new Date(Date.now() + 2 * 86400000).toISOString(),
    meeting_place: "Valley Green Inn, Wissahickon Valley Park, Philadelphia, PA",
    meeting_lat: 40.048,
    meeting_lng: -75.216,
    state: "PA",
    county: "Philadelphia",
    checkin_token: "demo",
    attendance_finalized_at: null,
    distance_miles: 6.2,
    elevation_ft: 620,
    difficulty: "moderate",
    terrain: "Wooded trails, some rocky sections",
    pace: null,
    gear: "Sturdy footwear, water",
    capacity: 14,
    cancel_cutoff_hours: 2,
    photo_url: null,
    status: "published",
    created_at: new Date().toISOString(),
  },
  {
    id: "demo-2",
    leader_id: "demo",
    type: "bike",
    title: "D&L Trail: Easton to Bethlehem",
    description: "Flat gravel rail-trail ride along the Lehigh River. Leisurely pace, no drop.",
    starts_at: new Date(Date.now() + 4 * 86400000).toISOString(),
    meeting_place: "Hugh Moore Park, Easton, PA",
    meeting_lat: 40.684,
    meeting_lng: -75.24,
    state: "PA",
    county: "Northampton",
    checkin_token: "demo",
    attendance_finalized_at: null,
    distance_miles: 18,
    elevation_ft: 150,
    difficulty: "easy",
    terrain: "gravel",
    pace: "12 mph, leisurely",
    gear: "Helmet, spare tube",
    capacity: 20,
    cancel_cutoff_hours: 2,
    photo_url: null,
    status: "published",
    created_at: new Date().toISOString(),
  },
];

export default async function HomePage() {
  let outings: Outing[] = DEMO_OUTINGS;
  let demo = true;
  if (isDbConfigured()) {
    try {
      const db = getDb();
      const rows = await db`
        SELECT * FROM outings
        WHERE status = 'published' AND starts_at > NOW()
        ORDER BY starts_at ASC LIMIT 6
      `;
      outings = rows as Outing[];
      demo = false;
    } catch (err) {
      console.error("[home] failed to load outings:", err);
    }
  }

  return (
    <>
      <section className="hero">
        <h1>Hike and ride together.</h1>
        <p>
          TravelGather is a hiking and biking club for eastern Pennsylvania and
          New Jersey. $49 a year, no outing fees — just show up and go.
        </p>
        <p>
          <Link className="btn" href="/join">Join the club — $49/year</Link>{" "}
          <Link className="btn secondary" href="/outings">Browse outings</Link>
        </p>
        <p className="small muted">
          New here? Your first outing is free — create an account, sign the
          waiver, and try one before you join.
        </p>
      </section>

      {demo && (
        <div className="notice amber">
          Demo data — connect Neon (DATABASE_URL) to show live outings.
        </div>
      )}

      <h2>Next outings</h2>
      <div className="grid cols-2">
        {outings.map((o) => (
          <OutingCard key={o.id} outing={o} />
        ))}
      </div>
      {outings.length === 0 && <p className="muted">No upcoming outings yet.</p>}
      <p>
        <Link href="/outings">See all outings →</Link>
      </p>
    </>
  );
}
