ALTER TABLE "draft" ADD COLUMN "post_error" text;--> statement-breakpoint
ALTER TABLE "draft" ADD COLUMN "provider_post_id" text;--> statement-breakpoint
ALTER TABLE "draft" ADD COLUMN "scheduled_for" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "zernio_profile_id" text;