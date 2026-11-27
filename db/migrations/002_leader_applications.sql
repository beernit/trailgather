-- 002_leader_applications.sql — leader applications (spec section 2).
-- Applicants must have attended at least 2 outings; an admin reviews.
-- (Admins can also promote any member directly, without an application.)
CREATE TABLE IF NOT EXISTS leader_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id TEXT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT REFERENCES members (id)
);
CREATE INDEX IF NOT EXISTS idx_leader_applications_status ON leader_applications (status);
CREATE INDEX IF NOT EXISTS idx_leader_applications_member ON leader_applications (member_id);
