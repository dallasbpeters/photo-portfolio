CREATE TABLE "invite" (
	"accepted_at" timestamp with time zone,
	"code" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"email" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"id" text PRIMARY KEY NOT NULL,
	"invited_by" text NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"team_id" text NOT NULL,
	CONSTRAINT "invite_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "team" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"owner_id" text
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "team_id" text;--> statement-breakpoint
ALTER TABLE "webhook" ADD COLUMN "team_id" text;--> statement-breakpoint
ALTER TABLE "webhook" ADD COLUMN "user_id" text;--> statement-breakpoint
ALTER TABLE "invite" ADD CONSTRAINT "invite_team_id_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."team"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team" ADD CONSTRAINT "team_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "invite_team" ON "invite" USING btree ("team_id");--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_team_id_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."team"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhook" ADD CONSTRAINT "webhook_team_id_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."team"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhook" ADD CONSTRAINT "webhook_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Everyone who had an account before teams writes for one founding team,
-- owned by the first admin (or the first person, if there is no admin).
INSERT INTO "team" ("id", "name", "owner_id")
SELECT 'founding', 'Founding team', "id" FROM "user"
ORDER BY ("role" = 'admin') DESC, "created_at" ASC
LIMIT 1
ON CONFLICT DO NOTHING;--> statement-breakpoint
UPDATE "user" SET "team_id" = 'founding'
WHERE "team_id" IS NULL AND EXISTS (SELECT 1 FROM "team" WHERE "id" = 'founding');--> statement-breakpoint
-- The one plan the site had is now the founding team's.
UPDATE "subscription" SET "id" = 'founding'
WHERE "id" = 'team' AND EXISTS (SELECT 1 FROM "team" WHERE "id" = 'founding');
