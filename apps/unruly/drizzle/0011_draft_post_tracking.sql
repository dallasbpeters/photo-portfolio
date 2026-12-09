ALTER TABLE "draft" ADD COLUMN "post_opened_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "draft" ADD COLUMN "post_opened_on" text;--> statement-breakpoint
ALTER TABLE "draft" ADD COLUMN "post_url" text;