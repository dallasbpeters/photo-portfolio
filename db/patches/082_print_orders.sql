-- Print orders from the client area (docs/plans/print-orders.md).
--
-- The studio makes each deliverable's print-ready PDF (the Mac kit sync) and
-- keeps it here. The client connects their own printer account (their API
-- key, sealed by api/_lib/sealed.ts) and orders from it; the printer bills
-- them. Additive only: three new tables.

CREATE TABLE IF NOT EXISTS print_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kit_id uuid NOT NULL REFERENCES brand_kits (id) ON DELETE CASCADE,
  -- Where it came from: "<boardId>:<frameId>", or "stationery:<id>".
  source text NOT NULL,
  name text NOT NULL,
  url text NOT NULL,
  -- A fingerprint of the design it was made from, to tell it is out of date.
  design text NOT NULL DEFAULT '',
  width_in double precision,
  height_in double precision,
  bleed_in double precision NOT NULL DEFAULT 0,
  pages integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kit_id, source)
);

CREATE TABLE IF NOT EXISTS printer_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kit_id uuid NOT NULL REFERENCES brand_kits (id) ON DELETE CASCADE,
  service text NOT NULL,
  -- The client's API key, sealed: only the server can open it.
  sealed_key text NOT NULL,
  -- The key's last four characters, to show which one is connected.
  key_hint text NOT NULL DEFAULT '',
  sandbox boolean NOT NULL DEFAULT false,
  connected_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kit_id, service)
);

CREATE TABLE IF NOT EXISTS print_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kit_id uuid NOT NULL REFERENCES brand_kits (id) ON DELETE CASCADE,
  service text NOT NULL,
  external_id text NOT NULL,
  sandbox boolean NOT NULL DEFAULT false,
  sku text NOT NULL,
  copies integer NOT NULL,
  files jsonb NOT NULL DEFAULT '[]'::jsonb,
  stage text NOT NULL DEFAULT 'InProgress',
  cost jsonb,
  placed_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS print_orders_kit_idx
  ON print_orders (kit_id, created_at DESC);

-- Row-level security: 999_row_level_security.sql covers new tables.
