/** Membership status helpers (spec section 3). */
import type { MemberStatus } from "./types";

export const GRACE_PERIOD_DAYS = 5;

/** Is this member allowed to sign up for outings? */
export function canSignUp(status: MemberStatus): boolean {
  return status === "active" || status === "grace";
}

/** Is the membership currently in the 5-day payment-failure grace window? */
export function graceEndsAt(graceStartedAt: string | null): Date | null {
  if (!graceStartedAt) return null;
  const end = new Date(graceStartedAt);
  end.setDate(end.getDate() + GRACE_PERIOD_DAYS);
  return end;
}

export function isGraceExpired(graceStartedAt: string | null, now = new Date()): boolean {
  const end = graceEndsAt(graceStartedAt);
  return end != null && now > end;
}

/** Human-readable membership state for the UI. */
export function statusLabel(status: MemberStatus): string {
  switch (status) {
    case "active":
      return "Active";
    case "grace":
      return `In grace period (${GRACE_PERIOD_DAYS} days to fix payment)`;
    case "lapsed":
      return "Lapsed — renew to sign up again";
    case "removed":
      return "Removed from the club";
    case "no_membership_yet":
      return "No membership yet";
  }
}
