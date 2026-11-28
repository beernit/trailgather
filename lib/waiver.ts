/** Versioned waiver (spec section 7). The newest waiver_versions row is current. */
import type { NeonQueryFn } from "./db";

export async function currentWaiver(db: NeonQueryFn): Promise<{ version: string; content: string } | null> {
  const rows = await db`SELECT version, content FROM waiver_versions ORDER BY created_at DESC LIMIT 1`;
  return (rows as { version: string; content: string }[])[0] ?? null;
}

/** Has this member signed the version that is current right now? */
export function hasSignedCurrent(
  member: { waiver_accepted_at?: string | null; waiver_version?: string | null } | null | undefined,
  waiver: { version: string } | null,
): boolean {
  return Boolean(waiver && member?.waiver_accepted_at && member.waiver_version === waiver.version);
}
