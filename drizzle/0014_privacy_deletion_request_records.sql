CREATE TABLE IF NOT EXISTS "privacy_deletion_request_records" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_key" text NOT NULL,
	"record" jsonb NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "privacy_deletion_request_owner_updated_idx" ON "privacy_deletion_request_records" USING btree ("owner_key","updated_at");