-- 011_checkin_overrides.sql — log of leader check-in actions (spec 5B).
-- Leaders can check someone in or undo it (dead phone, no signal), including
-- after the outing. Every override is logged.
CREATE TABLE IF NOT EXISTS checkin_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outing_id UUID NOT NULL REFERENCES outings (id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('check_in', 'undo')),
  performed_by TEXT NOT NULL REFERENCES members (id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  note TEXT
);
CREATE INDEX IF NOT EXISTS idx_checkin_overrides_outing ON checkin_overrides (outing_id);
