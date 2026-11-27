-- 010_member_badges.sql — badges earned by members.
-- awarded_by is NULL for automatic badges, set for admin-awarded specials.
CREATE TABLE IF NOT EXISTS member_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id TEXT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES badges (id) ON DELETE CASCADE,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  awarded_by TEXT REFERENCES members (id),
  UNIQUE (member_id, badge_id)
);
CREATE INDEX IF NOT EXISTS idx_member_badges_member ON member_badges (member_id);
