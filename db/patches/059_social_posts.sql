-- Social posts: a design sent to the owner's own social accounts through
-- Zernio (api/_lib/socialPosts.ts, config/socialPost.ts).
--
-- One row per picture per account. account_id is Zernio's id for the
-- account; provider_id is Zernio's id for the post, used to read its status
-- and to cancel it while it is scheduled.
-- status: pending (sent, not yet confirmed), scheduled, posted, error,
-- cancelled. post_url: the live post, once there is one. error: the
-- network's own reason, as Zernio passes it on.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS social_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id uuid REFERENCES boards (id) ON DELETE SET NULL,
  frame_id text,
  network text NOT NULL,
  account_id text,
  size_id text NOT NULL,
  image_url text NOT NULL,
  caption text NOT NULL DEFAULT '',
  scheduled_for timestamptz,
  provider_id text,
  status text NOT NULL DEFAULT 'pending',
  post_url text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS social_posts_board_idx
  ON social_posts (board_id, created_at DESC);
