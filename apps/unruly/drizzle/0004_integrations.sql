ALTER TABLE "webhook" ADD COLUMN "kind" text DEFAULT 'webhook' NOT NULL;--> statement-breakpoint
ALTER TABLE "webhook" ADD COLUMN "name" text;