import Link from "next/link";
import type { Outing } from "@/lib/types";
import { DIFFICULTY_TOOLTIPS } from "@/lib/types";
import { formatClubDateTime } from "@/lib/time";

export default function OutingCard({ outing, spotsLeft }: { outing: Outing; spotsLeft?: number }) {
  const when = formatClubDateTime(outing.starts_at, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return (
    <article className="card">
      <h3 style={{ marginTop: 0 }}>
        <Link href={`/outings/${outing.id}`}>{outing.title}</Link>
      </h3>
      <p className="muted small">
        {when} · {outing.county} County, {outing.state} ·{" "}
        {outing.type === "hike" ? "🥾 Hike" : "🚲 Bike"}
      </p>
      <p>
        <span className="tag" title={DIFFICULTY_TOOLTIPS[outing.difficulty]}>
          {outing.difficulty}
        </span>
        {outing.distance_miles != null && <span className="tag">{outing.distance_miles} mi</span>}
        {outing.elevation_ft != null && <span className="tag">{outing.elevation_ft} ft climb</span>}
        {spotsLeft != null && <span className="tag">{spotsLeft} spots left</span>}
      </p>
      {outing.description && <p>{outing.description}</p>}
    </article>
  );
}
