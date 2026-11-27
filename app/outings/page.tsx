import Link from "next/link";
import OutingCard from "@/components/OutingCard";
import { getDb, isDbConfigured } from "@/lib/db";
import { DEMO_OUTINGS } from "@/lib/demo";
import { SERVICE_AREA } from "@/lib/types";
import type { Outing } from "@/lib/types";

export const dynamic = "force-dynamic";

function filterOutings(
  outings: Outing[],
  params: Record<string, string | undefined>,
): Outing[] {
  return outings.filter((o) => {
    if (params.type && o.type !== params.type) return false;
    if (params.state && o.state !== params.state) return false;
    if (params.county && o.county !== params.county) return false;
    if (params.difficulty && o.difficulty !== params.difficulty) return false;
    if (params.date) {
      const day = new Date(params.date);
      const start = new Date(o.starts_at);
      if (start.toDateString() !== day.toDateString()) return false;
    }
    return true;
  });
}

export default async function OutingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  let outings: Outing[] = DEMO_OUTINGS;
  let demo = true;
  if (isDbConfigured()) {
    try {
      const db = getDb();
      const rows = await db`
        SELECT * FROM outings
        WHERE status = 'published' AND starts_at > NOW()
        ORDER BY starts_at ASC
      `;
      outings = rows as Outing[];
      demo = false;
    } catch (err) {
      console.error("[outings] failed to load:", err);
    }
  }
  const filtered = filterOutings(outings, params);
  const counties = [...(SERVICE_AREA.PA ?? []), ...(SERVICE_AREA.NJ ?? [])].sort();

  return (
    <>
      <h1>Outings</h1>
      <p className="muted">
        Hikes and rides across eastern Pennsylvania and New Jersey. Members see
        meeting places, routes, and rosters after signing up.
      </p>
      {demo && (
        <div className="notice amber">Demo data — connect Neon (DATABASE_URL) to show live outings.</div>
      )}
      <form method="get" className="filters" action="/outings">
        <select name="type" defaultValue={params.type ?? ""}>
          <option value="">Hike or bike</option>
          <option value="hike">Hike</option>
          <option value="bike">Bike</option>
        </select>
        <select name="state" defaultValue={params.state ?? ""}>
          <option value="">State</option>
          <option value="PA">Pennsylvania</option>
          <option value="NJ">New Jersey</option>
        </select>
        <select name="county" defaultValue={params.county ?? ""}>
          <option value="">County</option>
          {counties.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input type="date" name="date" defaultValue={params.date ?? ""} />
        <select name="difficulty" defaultValue={params.difficulty ?? ""}>
          <option value="">Difficulty</option>
          <option value="easy">Easy</option>
          <option value="moderate">Moderate</option>
          <option value="hard">Hard</option>
        </select>
        <button className="btn secondary" type="submit">Filter</button>
        <Link className="btn secondary" href="/outings">Clear</Link>
      </form>

      <div className="grid cols-2">
        {filtered.map((o) => (
          <OutingCard key={o.id} outing={o} />
        ))}
      </div>
      {filtered.length === 0 && (
        <p className="muted">No outings match those filters. Try clearing one.</p>
      )}
    </>
  );
}
