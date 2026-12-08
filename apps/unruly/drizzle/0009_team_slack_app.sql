ALTER TABLE "team" ADD COLUMN "slack_client_id" text;--> statement-breakpoint
ALTER TABLE "team" ADD COLUMN "slack_client_secret" text;--> statement-breakpoint
-- The Slack app set up site-wide before teams was the founding team's own.
-- Both values move as stored (the secret stays sealed with the same key).
UPDATE "team" SET
  "slack_client_id" = (SELECT "value" FROM "setting" WHERE "key" = 'slack.clientId'),
  "slack_client_secret" = (SELECT "value" FROM "setting" WHERE "key" = 'slack.clientSecret')
WHERE "id" = 'founding';--> statement-breakpoint
DELETE FROM "setting" WHERE "key" IN ('slack.clientId', 'slack.clientSecret');
