-- Client feedback from other websites (docs/plans/web-feedback.md).
--
-- A feedback project is one website a client reviews: the widget's script
-- tag carries its public `key`, and only the addresses in `origins` may use
-- it. `framer` lets a Framer site add its own address the first time the
-- widget loads there (api/_lib/feedbackProjects.ts checks it is a Framer
-- site first). A project with a `kit_id` is open to that brand's clients
-- only; without one, to every client.
--
-- The feedback itself lives in asset_comments, beside the comments on
-- library pictures: `url` is the page's address, `x` and `y` the pin's spot
-- inside the element `selector` finds (shares of its width and height), and
-- `view` the rest of what re-finds the spot and what the client saw (screen
-- size, scroll, the box they drew). Replies have `parent_id` set, as before.
--
-- Additive only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS feedback_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  key TEXT NOT NULL UNIQUE,
  origins TEXT[] NOT NULL DEFAULT '{}',
  kit_id UUID REFERENCES brand_kits (id) ON DELETE SET NULL,
  framer BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE asset_comments
  ADD COLUMN IF NOT EXISTS project_id UUID
    REFERENCES feedback_projects (id) ON DELETE CASCADE;
ALTER TABLE asset_comments ADD COLUMN IF NOT EXISTS kind TEXT;
ALTER TABLE asset_comments ADD COLUMN IF NOT EXISTS selector TEXT;
ALTER TABLE asset_comments ADD COLUMN IF NOT EXISTS page_title TEXT;
ALTER TABLE asset_comments ADD COLUMN IF NOT EXISTS screenshot_url TEXT;
ALTER TABLE asset_comments ADD COLUMN IF NOT EXISTS view JSONB;
ALTER TABLE asset_comments ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS asset_comments_project_idx
  ON asset_comments (project_id, url, created_at)
  WHERE project_id IS NOT NULL;
