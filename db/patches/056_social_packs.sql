-- Social packs: one design drawn at every platform size, sent to a client as
-- a link (/pack/<token>) they can open without signing in.
--
-- token: the unguessable part of the link, the only way in. revoked_at set
-- means the link no longer opens. files: [{ sizeId, group, label, w, h, url,
-- name }], the PNGs already in the public blob store. zip_url: all of them in
-- one archive, made when the pack is. brand: whose posts the "as posted"
-- previews show ({ name, handle, initial, logoUrl, site }), copied from the
-- kit at the time, so a later kit change does not alter what was sent.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS social_packs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  board_id uuid REFERENCES boards (id) ON DELETE SET NULL,
  title text NOT NULL,
  note text NOT NULL DEFAULT '',
  brand jsonb,
  files jsonb NOT NULL,
  zip_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

CREATE INDEX IF NOT EXISTS social_packs_board_idx
  ON social_packs (board_id, created_at DESC);
