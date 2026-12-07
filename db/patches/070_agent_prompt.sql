-- An agent's own direction: what it is to do with its skill, on its target,
-- each run (api/_lib/skillRunner.ts). Empty runs the skill as written.
--
-- Schema only. Idempotent like every patch.

ALTER TABLE asset_agents ADD COLUMN IF NOT EXISTS prompt text NOT NULL DEFAULT '';
