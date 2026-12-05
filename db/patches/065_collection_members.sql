-- Clients a collection is shared with: the client portal.
--
-- A client is a users row with role 'member' (as for shared boards, 053):
-- they sign in with Google and see only the collections shared with them.
-- There they comment on each asset, approve it or ask for changes, and, when
-- `can_upload` is set, add their own files to the collection.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS collection_members (
  collection_id UUID NOT NULL REFERENCES collections (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  can_upload BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (collection_id, user_id)
);

CREATE INDEX IF NOT EXISTS collection_members_user_idx
  ON collection_members (user_id);
