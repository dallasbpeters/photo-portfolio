-- Collections the images API serves without IMAGES_API_KEY
-- (api/_lib/publicImages.ts), so a public site such as a Framer page can
-- fetch them from the browser without putting the key in its code.
--
-- A table of its own, not a column on collections: code that reads it treats
-- a missing table as "nothing is public", so a site deployed before this
-- patch runs keeps working.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS public_image_collections (
  collection_id UUID PRIMARY KEY REFERENCES collections (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
