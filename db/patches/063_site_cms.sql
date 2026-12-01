-- The site builder's CMS: collections of items that a board's website pages
-- read through bindings (config/cmsBinding.ts), Framer CMS style.
--
-- A collection belongs to one board, because a board is a site. Its fields
-- are a short JSONB list ({id, name, type}), read and written together as
-- the collection's shape. An item's values are JSONB keyed by field id, so a
-- new field needs no column. Items are rows, not a list on the collection:
-- there may be hundreds, edited one at a time, each a draft until published.
--
-- Named site_cms_* because `collections` is the asset library (patch 029).
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS site_cms_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES boards (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  -- The path its collection page is served under, e.g. "blog".
  slug TEXT NOT NULL,
  fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (board_id, slug)
);

CREATE TABLE IF NOT EXISTS site_cms_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id UUID NOT NULL
    REFERENCES site_cms_collections (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published')),
  "values" JSONB NOT NULL DEFAULT '{}'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (collection_id, slug)
);

CREATE INDEX IF NOT EXISTS site_cms_items_order_idx
  ON site_cms_items (collection_id, sort_order);
