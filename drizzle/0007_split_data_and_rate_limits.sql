CREATE TABLE IF NOT EXISTS "contact_inquiries" (
	"reference_id" varchar(40) PRIMARY KEY NOT NULL,
	"kind" varchar(24) NOT NULL,
	"user_id" text,
	"name" varchar(100),
	"email" varchar(190),
	"contact" varchar(150),
	"category" varchar(80),
	"topic" varchar(120),
	"region" varchar(100),
	"preferred_reply" varchar(40),
	"message" text,
	"service_type" varchar(120),
	"phone" varchar(20),
	"details" text,
	"status" varchar(16) DEFAULT 'new' NOT NULL,
	"admin_note" text,
	"reviewed_by_name" varchar(80),
	"reviewed_at" timestamp with time zone,
	"received_at" timestamp with time zone NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL
);--> statement-breakpoint
ALTER TABLE "contact_inquiries" DROP CONSTRAINT IF EXISTS "contact_inquiries_kind_chk";--> statement-breakpoint
ALTER TABLE "contact_inquiries" ADD CONSTRAINT "contact_inquiries_kind_chk" CHECK ("contact_inquiries"."kind" IN ('contact', 'service_request'));--> statement-breakpoint
ALTER TABLE "contact_inquiries" DROP CONSTRAINT IF EXISTS "contact_inquiries_status_chk";--> statement-breakpoint
ALTER TABLE "contact_inquiries" ADD CONSTRAINT "contact_inquiries_status_chk" CHECK ("contact_inquiries"."status" IN ('new', 'in_progress', 'resolved'));--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "contact_inquiries" ADD CONSTRAINT "contact_inquiries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_inquiries_received_idx" ON "contact_inquiries" USING btree ("received_at","reference_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_inquiries_status_idx" ON "contact_inquiries" USING btree ("status","received_at");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "newsletter_subscribers" (
	"email" varchar(190) PRIMARY KEY NOT NULL,
	"source" varchar(80) DEFAULT 'web' NOT NULL,
	"subscribed_at" timestamp with time zone NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "newsletter_subscribers_subscribed_idx" ON "newsletter_subscribers" USING btree ("subscribed_at");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_conversation_records" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_key" text NOT NULL,
	"record" jsonb NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_conversation_owner_updated_idx" ON "ai_conversation_records" USING btree ("owner_key","updated_at");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rate_limit_buckets" (
	"bucket_key" varchar(256) PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"reset_at_ms" bigint NOT NULL
);