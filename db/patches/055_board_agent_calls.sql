-- The canvas agent's calls to Claude, one row each (api/boards/agent.ts).
--
-- What each reply used (tokens in, out, and read from or written to the
-- prompt cache), what it cost in US cents, which model answered, and who
-- asked: the owner, or a visitor by a hash of their address. A visitor's
-- calls are limited per minute and a board's visitors together per day, and
-- the admin's Usage page reports, all from these rows.
--
-- The token columns are added on their own, after the table: the first
-- version of this patch made the table without them, and CREATE TABLE IF NOT
-- EXISTS does nothing to a table that is already there.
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

ALTER TABLE board_agent_calls
  ADD COLUMN IF NOT EXISTS model text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS input_tokens integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS output_tokens integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cache_read_tokens integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cache_write_tokens integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS board_agent_calls_board_idx
  ON board_agent_calls (board_id, created_at DESC);

CREATE INDEX IF NOT EXISTS board_agent_calls_time_idx
  ON board_agent_calls (created_at DESC);
