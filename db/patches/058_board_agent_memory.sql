-- The canvas agent's memory of a board, and its saved conversations
-- (api/boards/agent-history.ts).
--
-- board_agent_memory holds one row per board: short notes the agent keeps
-- about the board — what its frames are for, the brand decisions made on it,
-- what the owner likes and does not — written with its remember and forget
-- tools and read into every new conversation, so a new chat starts knowing
-- the board rather than from nothing.
--
-- board_agent_threads holds each conversation as the AI SDK's UI messages,
-- so the owner can go back to one and carry on.
--
-- Owner only: a visitor's conversations are neither kept nor remembered.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS board_agent_memory (
  board_id uuid PRIMARY KEY REFERENCES boards (id) ON DELETE CASCADE,
  notes jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS board_agent_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id uuid NOT NULL REFERENCES boards (id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS board_agent_threads_board_idx
  ON board_agent_threads (board_id, updated_at DESC);
