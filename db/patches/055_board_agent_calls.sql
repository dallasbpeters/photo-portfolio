-- The canvas agent's calls to Claude, one row each (api/boards/agent.ts).
--
-- What each reply cost, in US cents, and who asked: the owner, or a visitor
-- by a hash of their address. A visitor's calls are limited per minute and a
-- board's visitors together per day, both counted from these rows.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS board_agent_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id uuid NOT NULL REFERENCES boards (id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('owner', 'visitor')),
  caller text NOT NULL,
  cents integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS board_agent_calls_board_idx
  ON board_agent_calls (board_id, created_at DESC);
