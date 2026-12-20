-- Who left a comment, so a client reads only their own threads.
--
-- A brand can be shared with more than one client. On the logo selection each
-- of them comments on the same options, and none of them is to read what
-- another wrote: a client is sent the comments they left and the studio's
-- answers to those, and nothing else. `author` is only a name to sign with,
-- so the account itself is kept here.
--
-- Null for a comment left before this patch, for a reply, and for an account
-- since deleted: those are the studio's to read on the Comments page.
--
-- Schema only. Idempotent like every patch.

ALTER TABLE brand_kit_comments
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS brand_kit_comments_user_idx
  ON brand_kit_comments (user_id) WHERE user_id IS NOT NULL;
