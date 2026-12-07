CREATE TABLE "subscription" (
	"cancel_at" timestamp with time zone,
	"customer_id" text,
	"id" text PRIMARY KEY NOT NULL,
	"item_id" text,
	"period_end" timestamp with time zone,
	"seat_cents" integer,
	"seats" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'none' NOT NULL,
	"stripe_id" text,
	"trial_end" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
