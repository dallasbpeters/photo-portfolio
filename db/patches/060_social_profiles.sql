-- Social posting per brand kit: each kit has its own Zernio profile, which
-- holds the accounts its client connects, and a link the client connects
-- from (/connect/<connect_token>) without signing in here.
--
-- social_profiles: one row per kit. profile_id is Zernio's id for the
-- profile. connect_token is the unguessable part of the client's link; a
-- new link replaces it, and the old one stops working.
--
-- social_posts gains the kit it was posted for, and the kind of post it was
-- ("instagram-post", config/guideSocialPosts.ts). Posts made from the
-- Social posts page have no Studio size, so size_id may be empty.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS social_profiles (
  kit_id uuid PRIMARY KEY REFERENCES brand_kits (id) ON DELETE CASCADE,
  profile_id text NOT NULL,
  connect_token text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE social_posts
  ADD COLUMN IF NOT EXISTS kit_id uuid REFERENCES brand_kits (id) ON DELETE CASCADE;
ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS post_kind text;
ALTER TABLE social_posts ALTER COLUMN size_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS social_posts_kit_idx
  ON social_posts (kit_id, created_at DESC);
