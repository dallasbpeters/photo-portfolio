-- The asset library: one record per file, whichever place it lives in.
--
-- A file can be a portfolio photo, an item in one or more collections, or
-- both. What it is called and where it sits stays in those tables; what the
-- studio decides about it (where it stands, how it is tagged, how good it is,
-- which file is the latest) lives here, once, so the same picture says the
-- same thing in the library, a collection and a client gallery.
--
-- Keyed by the file's URL, which is the one thing photos and collection_items
-- share. A new version changes that URL everywhere at once
-- (api/_lib/assetLibrary.ts), so the record follows the file.
--
-- A row exists only once something has been decided: an asset with no row is a
-- draft with no tags, rating or notes.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS asset_meta (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  url text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  tags text[] NOT NULL DEFAULT '{}',
  rating smallint,
  notes text,
  updated_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS asset_meta_url_key ON asset_meta (url);

-- Filtering by tag is the library's most common question.
CREATE INDEX IF NOT EXISTS asset_meta_tags_idx ON asset_meta USING gin (tags);

ALTER TABLE asset_meta DROP CONSTRAINT IF EXISTS asset_meta_status;
ALTER TABLE asset_meta
  ADD CONSTRAINT asset_meta_status
  CHECK (status IN ('draft', 'review', 'approved', 'final'));

ALTER TABLE asset_meta DROP CONSTRAINT IF EXISTS asset_meta_rating;
ALTER TABLE asset_meta
  ADD CONSTRAINT asset_meta_rating
  CHECK (rating IS NULL OR rating BETWEEN 1 AND 5);

-- Every file an asset has been, newest first when read. The current file is
-- in here too, so the history is one list rather than a list plus the asset.
CREATE TABLE IF NOT EXISTS asset_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES asset_meta (id) ON DELETE CASCADE,
  url text NOT NULL,
  width integer,
  height integer,
  note text,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS asset_versions_unique
  ON asset_versions (asset_id, url);

CREATE INDEX IF NOT EXISTS asset_versions_by_asset
  ON asset_versions (asset_id, created_at DESC);

-- Saved views: a name and the filters that make it, shared by every admin.
CREATE TABLE IF NOT EXISTS asset_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  filters jsonb NOT NULL DEFAULT '{}',
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE asset_views DROP CONSTRAINT IF EXISTS asset_views_named;
ALTER TABLE asset_views
  ADD CONSTRAINT asset_views_named CHECK (length(btrim(name)) > 0);

ALTER TABLE asset_meta ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_views ENABLE ROW LEVEL SECURITY;
