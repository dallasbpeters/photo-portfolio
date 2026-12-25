-- A canvas may hold several deliverables. Keep each stationery design tied to
-- the frame it came from instead of treating the whole board as the design.
ALTER TABLE brand_decks ADD COLUMN IF NOT EXISTS frame_id UUID;

ALTER TABLE brand_decks
  DROP CONSTRAINT IF EXISTS brand_decks_kit_id_board_id_key;

CREATE UNIQUE INDEX IF NOT EXISTS brand_decks_whole_board_uq
  ON brand_decks (kit_id, board_id)
  WHERE frame_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS brand_decks_canvas_frame_uq
  ON brand_decks (kit_id, board_id, frame_id)
  WHERE frame_id IS NOT NULL;

-- Reuse each existing canvas stationery row for the first matching frame. This
-- keeps its client copies and card pairing intact. Additional frames get rows
-- of their own below.
WITH stationery AS (
  SELECT DISTINCT ON (
    kit.id,
    deliverable ->> 'boardId',
    CASE
      WHEN deliverable ->> 'label' ~* 'letter[[:space:]]*heads?|stationery'
        THEN 'letterhead'
      ELSE 'card'
    END
  )
    kit.id AS kit_id,
    (deliverable ->> 'boardId')::uuid AS board_id,
    (deliverable ->> 'itemId')::uuid AS frame_id,
    CASE
      WHEN deliverable ->> 'label' ~* 'letter[[:space:]]*heads?|stationery'
        THEN 'letterhead'
      ELSE 'card'
    END AS kind,
    LEFT(BTRIM(deliverable ->> 'label'), 120) AS name
  FROM brand_kits AS kit
  INNER JOIN brand_kit_versions AS version
    ON version.id = kit.current_version_id
    AND version.brand_kit_id = kit.id
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(version.doc -> 'deliverables') = 'array'
        THEN version.doc -> 'deliverables'
      ELSE '[]'::jsonb
    END
  ) AS rows(deliverable)
  WHERE (deliverable ->> 'boardId')
      ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND (deliverable ->> 'itemId')
      ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND BTRIM(COALESCE(deliverable ->> 'label', '')) <> ''
    AND EXISTS (
      SELECT 1
      FROM board_items AS frame
      WHERE frame.id = (deliverable ->> 'itemId')::uuid
        AND frame.board_id = (deliverable ->> 'boardId')::uuid
        AND frame.kind = 'frame'
    )
    AND (
      deliverable ->> 'label'
        ~* '(business[[:space:]]+cards?|letter[[:space:]]*heads?|stationery)'
      OR deliverable ->> 'label' ~* '^cards?([[:space:][:punct:]]|$)'
    )
  ORDER BY
    kit.id,
    deliverable ->> 'boardId',
    CASE
      WHEN deliverable ->> 'label' ~* 'letter[[:space:]]*heads?|stationery'
        THEN 'letterhead'
      ELSE 'card'
    END,
    deliverable ->> 'label',
    deliverable ->> 'itemId'
)
-- migration-safety: keeps existing canvas deck and client-copy ids while
-- associating each deck with its first matching stationery frame.
UPDATE brand_decks AS deck
SET frame_id = stationery.frame_id,
    name = stationery.name
FROM stationery
WHERE deck.kit_id = stationery.kit_id
  AND deck.board_id = stationery.board_id
  AND deck.kind = stationery.kind
  AND deck.frame_id IS NULL
  -- The frame may already have a deck of its own: an earlier run of this
  -- patch, or the app, made one. Leave this row as the whole-board design
  -- rather than break brand_decks_canvas_frame_uq and fail the migration.
  AND NOT EXISTS (
    SELECT 1
    FROM brand_decks AS taken
    WHERE taken.kit_id = stationery.kit_id
      AND taken.board_id = stationery.board_id
      AND taken.frame_id = stationery.frame_id
  );

INSERT INTO brand_decks (kit_id, board_id, frame_id, kind, name)
SELECT DISTINCT
  kit.id,
  (deliverable ->> 'boardId')::uuid,
  (deliverable ->> 'itemId')::uuid,
  CASE
    WHEN deliverable ->> 'label' ~* 'letter[[:space:]]*heads?|stationery'
      THEN 'letterhead'
    ELSE 'card'
  END,
  LEFT(BTRIM(deliverable ->> 'label'), 120)
FROM brand_kits AS kit
INNER JOIN brand_kit_versions AS version
  ON version.id = kit.current_version_id
  AND version.brand_kit_id = kit.id
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(version.doc -> 'deliverables') = 'array'
      THEN version.doc -> 'deliverables'
    ELSE '[]'::jsonb
  END
) AS rows(deliverable)
WHERE (deliverable ->> 'boardId')
    ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND (deliverable ->> 'itemId')
    ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND BTRIM(COALESCE(deliverable ->> 'label', '')) <> ''
  AND EXISTS (
    SELECT 1
    FROM board_items AS frame
    WHERE frame.id = (deliverable ->> 'itemId')::uuid
      AND frame.board_id = (deliverable ->> 'boardId')::uuid
      AND frame.kind = 'frame'
  )
  AND (
    deliverable ->> 'label'
      ~* '(business[[:space:]]+cards?|letter[[:space:]]*heads?|stationery)'
    OR deliverable ->> 'label' ~* '^cards?([[:space:][:punct:]]|$)'
  )
  AND NOT EXISTS (
    SELECT 1
    FROM brand_decks AS existing
    WHERE existing.kit_id = kit.id
      AND existing.board_id = (deliverable ->> 'boardId')::uuid
      AND existing.frame_id = (deliverable ->> 'itemId')::uuid
  )
ON CONFLICT DO NOTHING;
