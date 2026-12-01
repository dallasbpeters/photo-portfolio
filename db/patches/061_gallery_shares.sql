-- Client galleries: a collection sent to a client as a private link
-- (/gallery/<token>) they open without signing in, mark favorites on, and
-- download from (api/_lib/galleries.ts, config/gallery.ts).
--
-- gallery_shares: one row per link. token is the unguessable part of the
-- link and the only way in. access: { hash, salt } when the link has a
-- password (scrypt, as a review's; never sent out). expires_at: after it the
-- link stops opening. revoked_at set means the owner turned it off.
-- allow_downloads: whether the page offers originals. pick_limit: how many
-- favorites the client may choose (their package), null for no limit.
-- submitted_at: when the client last sent their favorites.
--
-- gallery_picks: the client's favorites on one link, keyed by the collection
-- item's id (not its url), so a new version of a file keeps its picks.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS gallery_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  collection_id uuid NOT NULL REFERENCES collections (id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL DEFAULT '',
  access jsonb,
  expires_at timestamptz,
  allow_downloads boolean NOT NULL DEFAULT true,
  pick_limit integer CHECK (pick_limit IS NULL OR pick_limit > 0),
  client_name text,
  client_email text,
  client_note text,
  submitted_at timestamptz,
  view_count integer NOT NULL DEFAULT 0,
  last_viewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  revoked_at timestamptz
);

CREATE INDEX IF NOT EXISTS gallery_shares_collection_idx
  ON gallery_shares (collection_id, created_at DESC);

CREATE TABLE IF NOT EXISTS gallery_picks (
  share_id uuid NOT NULL REFERENCES gallery_shares (id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES collection_items (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (share_id, item_id)
);
