-- Each team's own story feed. Settings move from the site to the team, and
-- every pushed story belongs to a team. What was the site's before teams
-- was the founding team's, so it moves there.
CREATE TABLE "team_setting" (
	"key" text NOT NULL,
	"secret" boolean DEFAULT false NOT NULL,
	"team_id" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text,
	"value" text NOT NULL,
	CONSTRAINT "team_setting_team_id_key_pk" PRIMARY KEY("team_id","key")
);
--> statement-breakpoint
ALTER TABLE "team_setting" ADD CONSTRAINT "team_setting_team_id_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."team"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- The feed settings, as stored (secrets stay sealed with the same key).
INSERT INTO "team_setting" ("team_id", "key", "secret", "value", "updated_at", "updated_by")
SELECT 'founding', "key", "secret", "value", "updated_at", "updated_by" FROM "setting"
WHERE ("key" LIKE 'feed.%' OR "key" = 'webhook.inboundSecret')
  AND EXISTS (SELECT 1 FROM "team" WHERE "id" = 'founding')
ON CONFLICT DO NOTHING;--> statement-breakpoint
DELETE FROM "setting" WHERE "key" LIKE 'feed.%' OR "key" = 'webhook.inboundSecret';--> statement-breakpoint
-- Pushed stories: the founding team's. With no founding team there is no
-- one to give them to, so they go.
ALTER TABLE "pushed_story" ADD COLUMN "team_id" text;--> statement-breakpoint
UPDATE "pushed_story" SET "team_id" = 'founding'
WHERE EXISTS (SELECT 1 FROM "team" WHERE "id" = 'founding');--> statement-breakpoint
DELETE FROM "pushed_story" WHERE "team_id" IS NULL;--> statement-breakpoint
ALTER TABLE "pushed_story" ALTER COLUMN "team_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "pushed_story" DROP CONSTRAINT IF EXISTS "pushed_story_pkey";--> statement-breakpoint
ALTER TABLE "pushed_story" ADD CONSTRAINT "pushed_story_team_id_id_pk" PRIMARY KEY("team_id","id");--> statement-breakpoint
ALTER TABLE "pushed_story" ADD CONSTRAINT "pushed_story_team_id_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."team"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DROP INDEX IF EXISTS "pushed_story_received";--> statement-breakpoint
CREATE INDEX "pushed_story_received" ON "pushed_story" USING btree ("team_id","received_at");
