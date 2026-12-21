ALTER TABLE "media_assets" DROP CONSTRAINT IF EXISTS "media_assets_kind_chk";--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_kind_chk" CHECK ("media_assets"."kind" IN ('image', 'video', 'receipt'));--> statement-breakpoint
ALTER TABLE "media_assets" DROP CONSTRAINT IF EXISTS "media_assets_size_kind_chk";--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_size_kind_chk" CHECK (("media_assets"."kind" IN ('image', 'receipt') AND "media_assets"."size_bytes" > 0 AND "media_assets"."size_bytes" <= 5242880) OR ("media_assets"."kind" = 'video' AND "media_assets"."size_bytes" > 0 AND "media_assets"."size_bytes" <= 26214400));--> statement-breakpoint
ALTER TABLE "commission_records" ADD COLUMN IF NOT EXISTS "sold_quantity" integer;--> statement-breakpoint
ALTER TABLE "commission_records" ADD COLUMN IF NOT EXISTS "listing_total_quantity" integer;--> statement-breakpoint
ALTER TABLE "commission_records" ADD COLUMN IF NOT EXISTS "receipt_media_id" text REFERENCES "media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commission_records" ADD COLUMN IF NOT EXISTS "receipt_url" text;--> statement-breakpoint
ALTER TABLE "commission_records" ADD COLUMN IF NOT EXISTS "receipt_original_name" varchar(160);--> statement-breakpoint
ALTER TABLE "commission_records" ADD COLUMN IF NOT EXISTS "receipt_mime_type" varchar(64);--> statement-breakpoint
ALTER TABLE "commission_records" ADD COLUMN IF NOT EXISTS "idempotency_key" varchar(80);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commission_records_receipt_media_idx" ON "commission_records" USING btree ("receipt_media_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commission_records_seller_idempotency_uidx" ON "commission_records" USING btree ("seller_id", "idempotency_key") WHERE "idempotency_key" IS NOT NULL;
