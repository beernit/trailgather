-- 014_seed_badges.sql — starter automatic badges for v1 (spec 5C).
INSERT INTO badges (name, description, icon, criteria) VALUES
  ('First Outing', 'Completed your first outing.', '🥾', '{"kind":"outings","threshold":1}'::jsonb),
  ('5 Outings', 'Completed 5 outings.', '🥾', '{"kind":"outings","threshold":5}'::jsonb),
  ('10 Outings', 'Completed 10 outings.', '🥾', '{"kind":"outings","threshold":10}'::jsonb),
  ('25 Outings', 'Completed 25 outings.', '🥾', '{"kind":"outings","threshold":25}'::jsonb),
  ('50 Outings', 'Completed 50 outings.', '🏆', '{"kind":"outings","threshold":50}'::jsonb),
  ('50 Miles', 'Covered 50 miles on outings.', '🛤️', '{"kind":"miles","threshold":50}'::jsonb),
  ('100 Miles', 'Covered 100 miles on outings.', '🛤️', '{"kind":"miles","threshold":100}'::jsonb),
  ('250 Miles', 'Covered 250 miles on outings.', '🛤️', '{"kind":"miles","threshold":250}'::jsonb),
  ('First Time Leading', 'Led your first outing.', '🧭', '{"kind":"leading","threshold":1}'::jsonb),
  ('Clean Year', 'A full year with no no-shows.', '✨', '{"kind":"clean_year"}'::jsonb),
  ('Multi-Modal', 'Completed both a hike and a bike outing.', '🚲', '{"kind":"multi_modal"}'::jsonb)
ON CONFLICT (name) DO NOTHING;
