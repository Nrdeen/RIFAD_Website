CREATE TABLE IF NOT EXISTS "admin_report_schedule_records" (
  "id" text PRIMARY KEY NOT NULL,
  "owner_key" text NOT NULL,
  "record" jsonb NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_report_schedule_owner_updated_idx" ON "admin_report_schedule_records" ("owner_key", "updated_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admin_report_schedule_execution_records" (
  "id" text PRIMARY KEY NOT NULL,
  "schedule_id" text NOT NULL,
  "owner_key" text NOT NULL,
  "record" jsonb NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_report_schedule_exec_schedule_idx" ON "admin_report_schedule_execution_records" ("schedule_id", "updated_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_report_schedule_exec_owner_idx" ON "admin_report_schedule_execution_records" ("owner_key", "updated_at");