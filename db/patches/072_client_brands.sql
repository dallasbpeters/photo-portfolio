-- A brand shared with its clients: the client area (/shared).
--
-- Sharing a brand kit opens all of it to one client: the brand guide, the
-- brand's files, its slide decks, and its business cards and letterheads.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS brand_members (
  kit_id UUID NOT NULL REFERENCES brand_kits (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (kit_id, user_id)
);

CREATE INDEX IF NOT EXISTS brand_members_user_idx ON brand_members (user_id);

-- A slide deck: a board whose frames are the slides, in reading order.
CREATE TABLE IF NOT EXISTS brand_decks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kit_id UUID NOT NULL REFERENCES brand_kits (id) ON DELETE CASCADE,
  board_id UUID NOT NULL REFERENCES boards (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (kit_id, board_id)
);

-- A business card or a letterhead someone filled in. Everyone the brand is
-- shared with sees it.
CREATE TABLE IF NOT EXISTS brand_stationery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kit_id UUID NOT NULL REFERENCES brand_kits (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('card', 'letterhead')),
  name TEXT NOT NULL,
  -- { [layout id]: settings }: a card has a front and a back.
  sides JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS brand_stationery_kit_idx
  ON brand_stationery (kit_id, updated_at DESC);
