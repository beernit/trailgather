/**
 * Waitlist logic (spec section 4).
 * - Capacity limit; when a spot opens, the next waitlisted person is emailed
 *   and has 24 hours (or until the outing starts, if sooner) to claim it.
 * - An offered spot counts toward capacity until it expires.
 * - The leader is notified when an offer is accepted or expires.
 */
import type { NeonQueryFn } from "./db";
import { mailers, sendEmail } from "./email";
import { appUrl } from "./stripe";

export const WAITLIST_CLAIM_HOURS = 24;

export interface WaitlistOffer {
  signupId: string;
  memberId: string;
  email: string;
  firstName: string;
  expiresAt: Date;
}

/** Count confirmed + offered signups (both occupy capacity). */
export async function occupiedSpots(db: NeonQueryFn, outingId: string): Promise<number> {
  const rows = await db`
    SELECT COUNT(*)::int AS n FROM signups
    WHERE outing_id = ${outingId} AND status IN ('confirmed', 'offered')
  `;
  return (rows as { n: number }[])[0]?.n ?? 0;
}

/**
 * Offer the newly freed spot to the next waitlisted member (FIFO by signup
 * time). Marks their signup 'offered' with a claim deadline and emails them.
 * Returns the offer, or null when the waitlist is empty.
 */
export async function offerNextSpot(
  db: NeonQueryFn,
  outingId: string,
  outingTitle: string,
  startsAt: Date,
  leaderEmail: string | null,
): Promise<WaitlistOffer | null> {
  const next = await db`
    SELECT s.id AS signup_id, s.member_id, m.email, m.first_name
    FROM signups s JOIN members m ON m.id = s.member_id
    WHERE s.outing_id = ${outingId} AND s.status = 'waitlist'
    ORDER BY s.created_at ASC LIMIT 1
  `;
  const row = (next as any[])[0];
  if (!row) return null;
  const claimDeadline = new Date(Date.now() + WAITLIST_CLAIM_HOURS * 60 * 60 * 1000);
  const expiresAt = claimDeadline < startsAt ? claimDeadline : startsAt;
  await db`
    UPDATE signups SET status = 'offered', offered_at = NOW()
    WHERE id = ${row.signup_id}
  `;
  await mailers.waitlistOffer(
    row.email,
    outingTitle,
    `${appUrl()}/api/waitlist/claim?signup=${row.signup_id}`,
  );
  return {
    signupId: row.signup_id,
    memberId: row.member_id,
    email: row.email,
    firstName: row.first_name,
    expiresAt,
  };
}

/** Expire stale offers (24h passed or outing started): back to waitlist + notify. */
export async function expireStaleOffers(db: NeonQueryFn): Promise<void> {
  const stale = await db`
    SELECT s.id AS signup_id, s.member_id, m.email, o.title, o.starts_at, o.leader_id
    FROM signups s
    JOIN members m ON m.id = s.member_id
    JOIN outings o ON o.id = s.outing_id
    WHERE s.status = 'offered'
      AND (s.offered_at < NOW() - make_interval(hours => 24) OR o.starts_at <= NOW())
  `;
  for (const row of stale as any[]) {
    await db`UPDATE signups SET status = 'waitlist' WHERE id = ${row.signup_id}`;
    await mailers.waitlistExpired(row.email, row.title);
    const leader = await db`SELECT email FROM members WHERE id = ${row.leader_id} LIMIT 1`;
    const leaderEmail = (leader as { email: string }[])[0]?.email;
    if (leaderEmail) {
      await sendEmail({
        to: leaderEmail,
        subject: `Waitlist offer expired: ${row.title}`,
        html: `<p>The waitlist offer for <strong>${row.title}</strong> expired unclaimed. The spot was offered to the next person on the waitlist.</p>`,
      });
    }
  }
}
