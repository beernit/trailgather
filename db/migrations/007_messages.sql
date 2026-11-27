-- 007_messages.sql — messages (spec section 4).
-- Member -> leader (private, recipient_id = leader) or leader broadcast
-- (recipient_id NULL; recipients live in message_recipients).
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outing_id UUID NOT NULL REFERENCES outings (id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES members (id),
  recipient_id TEXT REFERENCES members (id),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_messages_outing ON messages (outing_id);
CREATE INDEX IF NOT EXISTS idx_messages_recipient ON messages (recipient_id);
