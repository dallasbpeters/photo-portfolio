-- Integrations belong to a team or a person, never the whole site. The
-- connections made site-wide before teams belong to the founding team.
UPDATE "webhook" SET "team_id" = 'founding'
WHERE "user_id" IS NULL AND "team_id" IS NULL
  AND EXISTS (SELECT 1 FROM "team" WHERE "id" = 'founding');
