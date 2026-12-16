-- Recipes a client may run: the client view of a board recipe (030).
--
-- The admin opens a recipe to clients, says which parts of it they fill in and
-- how many pictures each of them may make in a month, and shares it with their
-- address. The client sees those fields and the pictures, never the graph, the
-- models or the base prompt (config/clientRecipes.ts).
--
-- A run lives here rather than on a board: it is worked out from the recipe's
-- version and the client's answers, so no board is made for it.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS client_recipes (
  recipe_id UUID PRIMARY KEY REFERENCES recipes (id) ON DELETE CASCADE,
  -- The version the fields were set up against. A later version can have other
  -- nodes, so clients keep this one until the admin saves the setup again.
  recipe_version_id UUID NOT NULL
    REFERENCES recipe_versions (id) ON DELETE CASCADE,
  -- FieldSetting[]: each open part, who fills it, and its hidden base words.
  fields JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(fields) = 'array'),
  -- Pictures each client may make in a calendar month.
  monthly_limit INTEGER NOT NULL DEFAULT 50 CHECK (monthly_limit >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS recipe_members (
  recipe_id UUID NOT NULL REFERENCES recipes (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (recipe_id, user_id)
);

CREATE INDEX IF NOT EXISTS recipe_members_user_idx
  ON recipe_members (user_id);

CREATE TABLE IF NOT EXISTS recipe_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID NOT NULL REFERENCES recipes (id) ON DELETE CASCADE,
  recipe_version_id UUID NOT NULL
    REFERENCES recipe_versions (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- The fields as they were set when it started, so a change to the setup
  -- halfway through does not change a run already paid for.
  fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  -- What the client gave, by field key.
  inputs JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- What each node has made so far: { [node key]: { done, result } }.
  nodes JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'running'
    CHECK (status IN ('running', 'succeeded', 'failed')),
  -- What the client is told, and what really happened (for the admin).
  error TEXT,
  error_detail TEXT,
  -- Held while one request works on it, so two open tabs never pay twice.
  busy_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS recipe_runs_user_idx
  ON recipe_runs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS recipe_runs_recipe_idx
  ON recipe_runs (recipe_id, created_at DESC);

-- One row per client, recipe and month. Counted up before each model call, in
-- one statement that refuses to pass the limit.
CREATE TABLE IF NOT EXISTS recipe_usage (
  recipe_id UUID NOT NULL REFERENCES recipes (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  month DATE NOT NULL,
  used INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0),
  PRIMARY KEY (recipe_id, user_id, month)
);
