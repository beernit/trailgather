-- 003_outings.sql — outings (spec section 5).
-- cancel_cutoff_hours: leader-configured cancellation cut-off (default 2h).
-- checkin_token: unguessable token behind the check-in QR code.
-- meeting_lat / meeting_lng: coordinates for a landmark meeting place.
CREATE TABLE IF NOT EXISTS outings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  leader_id TEXT NOT NULL REFERENCES members (id),
  type TEXT NOT NULL CHECK (type IN ('hike', 'bike')),
  title TEXT NOT NULL,
  description TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  meeting_place TEXT NOT NULL,
  meeting_lat DOUBLE PRECISION,
  meeting_lng DOUBLE PRECISION,
  state TEXT NOT NULL CHECK (state IN ('PA', 'NJ')),
  county TEXT NOT NULL,
  checkin_token TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  attendance_finalized_at TIMESTAMPTZ,
  distance_miles NUMERIC(6, 2),
  elevation_ft INTEGER,
  difficulty TEXT NOT NULL DEFAULT 'moderate' CHECK (difficulty IN ('easy', 'moderate', 'hard')),
  terrain TEXT,
  pace TEXT,
  gear TEXT,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  cancel_cutoff_hours INTEGER NOT NULL DEFAULT 2 CHECK (cancel_cutoff_hours >= 2),
  photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_outings_starts_at ON outings (starts_at);
CREATE INDEX IF NOT EXISTS idx_outings_leader ON outings (leader_id);
CREATE INDEX IF NOT EXISTS idx_outings_type_county ON outings (type, state, county);
