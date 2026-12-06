-- Skills and agents for the asset library (config/assetSkills.ts).
--
-- A skill is a saved instruction Claude follows on one picture, with one
-- kind of result (`output`: tags, alt, title, notes or check). An agent runs
-- one skill on its own on a schedule, over a saved view or the whole
-- library. `asset_skill_runs` remembers which file each skill has done, so
-- an agent does each file once.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS asset_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  instruction TEXT NOT NULL,
  output TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE asset_skills DROP CONSTRAINT IF EXISTS asset_skills_output;
ALTER TABLE asset_skills
  ADD CONSTRAINT asset_skills_output
  CHECK (output IN ('tags', 'alt', 'title', 'notes', 'check', 'actions'));

CREATE TABLE IF NOT EXISTS asset_agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  skill_id UUID NOT NULL REFERENCES asset_skills (id) ON DELETE CASCADE,
  view_id UUID REFERENCES asset_views (id) ON DELETE SET NULL,
  schedule TEXT NOT NULL DEFAULT 'daily',
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES users (id) ON DELETE SET NULL,
  last_run_at TIMESTAMPTZ,
  last_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE asset_agents DROP CONSTRAINT IF EXISTS asset_agents_schedule;
ALTER TABLE asset_agents
  ADD CONSTRAINT asset_agents_schedule
  CHECK (schedule IN ('daily', 'weekly', 'manual'));

CREATE TABLE IF NOT EXISTS asset_skill_runs (
  skill_id UUID NOT NULL REFERENCES asset_skills (id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  ok BOOLEAN NOT NULL,
  ran_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (skill_id, url)
);
