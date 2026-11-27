-- 013_waiver_versions.sql — versioned waiver text (spec section 7).
-- Members record which version they accepted (members.waiver_version);
-- check-in requires the current version.
CREATE TABLE IF NOT EXISTS waiver_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version TEXT NOT NULL UNIQUE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
