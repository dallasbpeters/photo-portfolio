-- Which of the Studio's picture tools one client of a brand may use.
--
-- NULL is every tool, as it was before this column: a client shared a brand
-- before now keeps them all. A list, even an empty one, is only those.
--
-- Schema only. Idempotent like every patch.

ALTER TABLE brand_members ADD COLUMN IF NOT EXISTS tools JSONB;
