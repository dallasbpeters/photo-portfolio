-- What an agent that does tasks works on (api/_lib/agentTask.ts): a board,
-- a page or a brand kit, as "board:<id>", "page:<slug>" or "kit:<id>".
-- Null works anywhere in the app. A Library view stays in view_id.
--
-- Schema only. Idempotent like every patch.

ALTER TABLE asset_agents ADD COLUMN IF NOT EXISTS target text;
