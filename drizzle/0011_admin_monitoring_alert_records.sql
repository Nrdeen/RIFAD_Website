CREATE TABLE IF NOT EXISTS "admin_monitoring_alert_records" (
  "id" text PRIMARY KEY NOT NULL,
  "owner_key" text NOT NULL,
  "record" jsonb NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_monitoring_alert_owner_updated_idx" ON "admin_monitoring_alert_records" ("owner_key", "updated_at");