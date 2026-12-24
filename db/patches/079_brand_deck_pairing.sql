ALTER TABLE brand_decks
  ADD COLUMN IF NOT EXISTS paired_deck_id uuid;

CREATE INDEX IF NOT EXISTS brand_decks_paired_deck_id_idx
  ON brand_decks (paired_deck_id);
