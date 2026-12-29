-- A brand kit's Airtable table (docs/plans/airtable.md).
--
-- The studio reads its own Airtable with one token (AIRTABLE_TOKEN). Each
-- brand kit can point at one table of client content; its rows fill text
-- and picture layers on the canvas and in designs. Additive only.
CREATE TABLE IF NOT EXISTS kit_airtable (
  kit_id uuid PRIMARY KEY REFERENCES brand_kits (id) ON DELETE CASCADE,
  base_id text NOT NULL,
  table_id text NOT NULL,
  -- "Base name / Table name", for showing the link without asking Airtable.
  label text NOT NULL DEFAULT '',
  -- Airtable's picture addresses expire in hours: each picture placed is
  -- copied to Blob once. { "<attachment id>": "<blob url>" }
  pictures jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
