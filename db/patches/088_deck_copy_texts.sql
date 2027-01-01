-- A client's own text elements in a copy of a card, letterhead or deck:
-- each line of the design's words as its own element, and any they add.
-- [{ id, frameId, body, x, y, width, height, fontSize, textStyle, from? }]
-- Null: the copy has none of its own yet (config/deckTexts.ts).
--
-- Schema only. Idempotent like every patch.

ALTER TABLE brand_deck_copies ADD COLUMN IF NOT EXISTS texts JSONB;
