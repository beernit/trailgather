-- 004_signups.sql — signups (spec sections 4, 5B).
-- status: confirmed / waitlist / offered / canceled.
-- offered_at: when a waitlist offer was made (24h claim window).
-- A no-show is derived at finalisation: confirmed + never checked in, or
-- canceled inside the cut-off window (see lib/noshows.ts).
CREATE TABLE IF NOT EXISTS signups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outing_id UUID NOT NULL REFERENCES outings (id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'confirmed'
    CHECK (status IN ('confirmed', 'waitlist', 'offered', 'canceled')),
  offered_at TIMESTAMPTZ,
  canceled_at TIMESTAMPTZ,
  checked_in_at TIMESTAMPTZ,
  checkin_method TEXT CHECK (checkin_method IN ('qr', 'button', 'leader')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (outing_id, member_id)
);
CREATE INDEX IF NOT EXISTS idx_signups_outing_status ON signups (outing_id, status);
CREATE INDEX IF NOT EXISTS idx_signups_member ON signups (member_id);
