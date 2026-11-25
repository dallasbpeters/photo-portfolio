-- Visitors editing a published board, and the board's version history.
--
-- boards.edit_access: the password a visitor gives to change what a board's
-- frames expose (their components' text), as a scrypt hash and its salt,
-- { "hash", "salt" }, or null when visitors may not edit. Never sent out.
--
-- board_versions: the board's items after a change, with who made it and
-- when: the owner's saves (one row per ten minutes of work, kept current),
-- each visitor's edit, and each restore. Restoring puts a row's items back.
--
-- Schema only. Idempotent like every patch.

ALTER TABLE boards ADD COLUMN IF NOT EXISTS edit_access jsonb;

CREATE TABLE IF NOT EXISTS board_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id uuid NOT NULL REFERENCES boards (id) ON DELETE CASCADE,
  items jsonb NOT NULL,
  author text NOT NULL,
  source text NOT NULL CHECK (source IN ('owner', 'visitor', 'restore')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS board_versions_board_idx
  ON board_versions (board_id, created_at DESC);
