-- Pinterest: the admin's own account, connected once (OAuth), so the board
-- panel lists every board and pin without pasting a link.
--
-- Stored per user like canva_tokens: the token reads that person's boards,
-- secret ones included. The states table parks the one-time OAuth state
-- between api/pinterest/account (connect) and api/pinterest/callback.
--
-- Idempotent like every patch.

CREATE TABLE IF NOT EXISTS pinterest_tokens (
  user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  -- When the access token stops being accepted; refreshed just before use.
  expires_at TIMESTAMPTZ NOT NULL,
  username TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pinterest_oauth_states (
  state TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
