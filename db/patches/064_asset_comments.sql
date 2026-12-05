-- Comments pinned on a library asset: a point on a picture, or a moment in a
-- clip, with a thread of replies under it.
--
-- Keyed by the file's URL, like asset_meta: a new version moves its comments
-- with it (api/_lib/assetComments.ts). `x` and `y` are where the pin sits, as
-- shares of the picture's width and height (0 to 1); `at` is the clip's time
-- in seconds; all three are empty for a comment on the asset as a whole. A
-- reply has `parent_id` set to the comment it answers, and no pin of its own.
-- `resolved` stays false until someone marks the thread done.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS asset_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  url TEXT NOT NULL,
  parent_id UUID REFERENCES asset_comments (id) ON DELETE CASCADE,
  x REAL,
  y REAL,
  at REAL,
  body TEXT NOT NULL,
  author TEXT NOT NULL,
  author_id UUID REFERENCES users (id) ON DELETE SET NULL,
  resolved BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS asset_comments_url_idx
  ON asset_comments (url, created_at);

ALTER TABLE asset_comments DROP CONSTRAINT IF EXISTS asset_comments_pin;
ALTER TABLE asset_comments
  ADD CONSTRAINT asset_comments_pin
  CHECK (
    (x IS NULL OR x BETWEEN 0 AND 1)
    AND (y IS NULL OR y BETWEEN 0 AND 1)
    AND (at IS NULL OR at >= 0)
  );
