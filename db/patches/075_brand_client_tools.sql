-- Which of the Studio's picture tools a brand's clients may use.
--
-- One list for the brand, set before anyone is invited. A client with a list
-- of their own (brand_members.tools, patch 074) keeps that; a client without
-- one follows this. No row, or NULL, is every tool.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS brand_client_tools (
  kit_id UUID PRIMARY KEY REFERENCES brand_kits (id) ON DELETE CASCADE,
  tools JSONB
);
