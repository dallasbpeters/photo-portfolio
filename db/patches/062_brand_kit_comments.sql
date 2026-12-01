-- Comments on a brand guide, one per section they are about.
--
-- Left from the "Comment" button beside each section's title on
-- /admin/brand-kits/<id>/guide, by whoever is signed in, and read and answered
-- on the admin's Comments page (never shown on the guide). `section` is the
-- section's title as the guide shows it ("Color"); `anchor` is its id on the
-- page ("color"), so the Comments page can link back to it. A reply has
-- `parent_id` set to the comment it answers. `resolved` stays false until
-- someone marks the comment done.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS brand_kit_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kit_id UUID NOT NULL REFERENCES brand_kits (id) ON DELETE CASCADE,
  parent_id UUID REFERENCES brand_kit_comments (id) ON DELETE CASCADE,
  section TEXT NOT NULL,
  anchor TEXT NOT NULL DEFAULT '',
  author TEXT NOT NULL,
  body TEXT NOT NULL,
  resolved BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS brand_kit_comments_kit_idx
  ON brand_kit_comments (kit_id, created_at);
