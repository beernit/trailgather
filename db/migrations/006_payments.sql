-- 006_payments.sql — payments (spec sections 3, 3A).
-- kind is 'dues' only: outings are free, so there are no outing payments.
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id TEXT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'dues' CHECK (kind IN ('dues')),
  amount_cents INTEGER NOT NULL,
  stripe_session_id TEXT,
  stripe_invoice_id TEXT,
  stripe_subscription_id TEXT,
  status TEXT NOT NULL DEFAULT 'succeeded'
    CHECK (status IN ('succeeded', 'failed', 'refunded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payments_member ON payments (member_id);
