-- 008_message_recipients.sql — recipients of leader broadcast messages.
CREATE TABLE IF NOT EXISTS message_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES messages (id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (message_id, member_id)
);
CREATE INDEX IF NOT EXISTS idx_message_recipients_member ON message_recipients (member_id);
