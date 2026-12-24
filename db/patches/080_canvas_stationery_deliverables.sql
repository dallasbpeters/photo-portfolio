-- Canvas business cards and letterheads are editable client designs. Older
-- kits stored them only as static deliverables, so clients could download but
-- could not fill them in. Mirror current stationery deliverables into the
-- canvas deck table; its existing unique key makes this safe to re-run.
INSERT INTO brand_decks (kit_id, board_id, kind, name)
SELECT DISTINCT ON (kit.id, deliverable ->> 'boardId')
  kit.id,
  (deliverable ->> 'boardId')::uuid,
  CASE
    WHEN deliverable ->> 'label' ILIKE '%letterhead%'
      OR deliverable ->> 'label' ILIKE '%letter head%'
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
WHERE (deliverable ->> 'boardId') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND BTRIM(COALESCE(deliverable ->> 'label', '')) <> ''
  AND (
    deliverable ->> 'label' ILIKE '%card%'
    OR deliverable ->> 'label' ILIKE '%letterhead%'
    OR deliverable ->> 'label' ILIKE '%letter head%'
    OR deliverable ->> 'label' ILIKE '%stationery%'
  )
ORDER BY kit.id, deliverable ->> 'boardId', deliverable ->> 'label'
ON CONFLICT (kit_id, board_id) DO UPDATE
SET kind = EXCLUDED.kind, name = EXCLUDED.name;
