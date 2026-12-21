# Durable worker queue

- **Tables:** `newsletter_send_jobs` (migration `0018_newsletter_send_queue.sql`)
- **Worker:** `NewsletterSendWorker` — **off** unless `NEWSLETTER_SEND_WORKER_ENABLED=true`
- **Claim:** status `pending` → `claimed` with worker id; stale reclaim via `NEWSLETTER_SEND_WORKER_STALE_MS`
- **Retry:** exponential backoff; `dead` after `NEWSLETTER_SEND_WORKER_MAX_ATTEMPTS`
- **Idempotency:** `idempotency_key` unique per campaign/email/version
- **Cancel:** `cancelPendingJobsForCampaign` on schedule cancel
- **Emergency:** `NEWSLETTER_EMERGENCY_DISABLE` / `MARKETING_EMAIL_EMERGENCY_STOP` → null transport
- **JSON backend:** `sendJobs[]` in `newsletter-campaign-store.json` (same semantics)
- **Shutdown:** workers stopped in `server.close()` (does not affect report scheduler when disabled)