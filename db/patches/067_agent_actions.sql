-- Skills that do tasks with the app's tools, not picture by picture
-- (api/_lib/agentTask.ts): a new kind of result, "actions".
--
-- Schema only. Idempotent like every patch.

ALTER TABLE asset_skills DROP CONSTRAINT IF EXISTS asset_skills_output;
ALTER TABLE asset_skills
  ADD CONSTRAINT asset_skills_output
  CHECK (output IN ('tags', 'alt', 'title', 'notes', 'check', 'actions'));
