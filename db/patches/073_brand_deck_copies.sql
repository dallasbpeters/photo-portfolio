-- Cards, letterheads and slides designed on the canvas, and a client's own
-- words in them.
--
-- A deck was always a board whose frames are slides. A board can now also be
-- the design of a business card or a letterhead: the same thing, of a kind.
-- A copy is one client's words for a design, by text layer. It holds words
-- only, so the look is always the board's.
--
-- Schema only. Idempotent like every patch.

ALTER TABLE brand_decks ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'slides';

CREATE TABLE IF NOT EXISTS brand_deck_copies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kit_id UUID NOT NULL REFERENCES brand_kits (id) ON DELETE CASCADE,
  deck_id UUID NOT NULL REFERENCES brand_decks (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  -- { [text layer id]: words }
  words JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS brand_deck_copies_kit_idx
  ON brand_deck_copies (kit_id, updated_at DESC);
