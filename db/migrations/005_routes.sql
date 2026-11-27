-- 005_routes.sql — routes (spec 5A).
-- One route per outing in v1. geometry is a simplified GeoJSON LineString.
-- source_url covers link-only routes (Strava / Ride with GPS / AllTrails).
CREATE TABLE IF NOT EXISTS routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outing_id UUID NOT NULL UNIQUE REFERENCES outings (id) ON DELETE CASCADE,
  source TEXT,
  source_url TEXT,
  file_url TEXT,
  file_type TEXT CHECK (file_type IN ('gpx', 'tcx', 'fit')),
  geometry JSONB,
  distance_miles NUMERIC(6, 2),
  elevation_ft INTEGER,
  elevation_loss_ft INTEGER,
  duration_minutes INTEGER,
  avg_speed_mph NUMERIC(4, 1),
  rights_confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
