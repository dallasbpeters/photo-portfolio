CREATE TABLE "pushed_story" (
	"id" text PRIMARY KEY NOT NULL,
	"raw" jsonb NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "setting" (
	"key" text PRIMARY KEY NOT NULL,
	"secret" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text,
	"value" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "webhook" (
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"events" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"id" text PRIMARY KEY NOT NULL,
	"last_at" timestamp with time zone,
	"last_result" text,
	"secret" text NOT NULL,
	"url" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "pushed_story_received" ON "pushed_story" USING btree ("received_at");