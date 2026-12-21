# Production storage (§9) — documentation only

Report artifacts: `DATA_DIR/admin-report-artifacts/{opaqueJobId}/`. Metadata: `admin_report_job_records` when `STORAGE_BACKEND=postgres`. Fail-closed 503 if Postgres required but unavailable. Multi-instance: shared PG + shared filesystem or object storage required for artifacts — **not configured in this closure** (checklist for ops).