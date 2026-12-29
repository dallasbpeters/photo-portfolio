-- Print orders paid by card (docs/plans/print-orders.md).
--
-- The studio orders from its own Prodigi account (PRODIGI_API_KEY). The
-- client pays Prodigi's own price through Stripe Checkout, and the order is
-- sent to Prodigi when Stripe says it is paid. Additive only: one new table
-- and new columns on print_orders. printer_accounts (082) is no longer used.

-- What the studio has set up to print: a Prodigi product, its options, and
-- which print file goes on each printed side.
CREATE TABLE IF NOT EXISTS print_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kit_id uuid NOT NULL REFERENCES brand_kits (id) ON DELETE CASCADE,
  label text NOT NULL,
  service text NOT NULL DEFAULT 'prodigi',
  sku text NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- [{ "printArea": "default", "fileId": "<print_files.id>" }]
  assets jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS print_products_kit_idx
  ON print_products (kit_id, label);

-- An order exists before the printer has it: while it waits for payment.
ALTER TABLE print_orders ALTER COLUMN external_id DROP NOT NULL;

ALTER TABLE print_orders
  ADD COLUMN IF NOT EXISTS product_id uuid
    REFERENCES print_products (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS label text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- The files as sent: [{ "printArea", "name", "url" }].
  ADD COLUMN IF NOT EXISTS assets jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS shipping_method text,
  ADD COLUMN IF NOT EXISTS country_code text,
  ADD COLUMN IF NOT EXISTS stripe_session_id text,
  -- What the client paid, as Stripe says: { "amount", "currency" }.
  ADD COLUMN IF NOT EXISTS paid jsonb,
  ADD COLUMN IF NOT EXISTS recipient jsonb,
  -- Why an order is on hold, for the studio.
  ADD COLUMN IF NOT EXISTS problem text;

CREATE UNIQUE INDEX IF NOT EXISTS print_orders_session_idx
  ON print_orders (stripe_session_id)
  WHERE stripe_session_id IS NOT NULL;

-- Row-level security: 999_row_level_security.sql covers new tables.
