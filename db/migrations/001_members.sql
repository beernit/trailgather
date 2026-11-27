-- 001_members.sql — members (spec section 9).
-- One row per account. Trial users (no paid membership yet) also live here
-- with status = 'no_membership_yet'. Auth identity comes from Neon Auth
-- (Stack); members.id matches the Stack user id.
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  address TEXT,
  telephone TEXT,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'leader', 'admin')),
  emergency_name TEXT,
  emergency_phone TEXT,
  membership_expires_at TIMESTAMPTZ,
  waiver_accepted_at TIMESTAMPTZ,
  waiver_version TEXT,
  is_adult_confirmed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'no_membership_yet'
    CHECK (status IN ('active', 'grace', 'lapsed', 'removed', 'no_membership_yet')),
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  grace_started_at TIMESTAMPTZ,
  trial_used_at TIMESTAMPTZ,
  removed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_members_status ON members (status);
CREATE INDEX IF NOT EXISTS idx_members_stripe_customer ON members (stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_members_stripe_subscription ON members (stripe_subscription_id);
