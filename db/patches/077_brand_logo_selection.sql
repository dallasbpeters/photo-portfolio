-- Curated logo options for client review, with one response per shared client.
-- Discussion stays in brand_kit_comments, anchored to each option's UUID.

CREATE TABLE IF NOT EXISTS brand_kit_logo_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kit_id UUID NOT NULL REFERENCES brand_kits (id) ON DELETE CASCADE,
  logo_url TEXT NOT NULL,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (kit_id, logo_url)
);

CREATE INDEX IF NOT EXISTS brand_kit_logo_options_order_idx
  ON brand_kit_logo_options (kit_id, active, sort_order);

CREATE TABLE IF NOT EXISTS brand_kit_logo_feedback (
  option_id UUID NOT NULL REFERENCES brand_kit_logo_options (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  selected BOOLEAN NOT NULL DEFAULT false,
  rating SMALLINT CHECK (rating BETWEEN 1 AND 5),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (option_id, user_id)
);
