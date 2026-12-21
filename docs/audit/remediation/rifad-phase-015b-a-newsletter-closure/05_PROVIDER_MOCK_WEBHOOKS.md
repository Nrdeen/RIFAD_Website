# Provider (mock) + webhooks

- **Production:** non-`mock` `MARKETING_EMAIL_PROVIDER` → transport `null` (fail-closed)
- **Mock outbox:** `mock-email-outbox/*.json`
- **Webhook:** `POST /api/v1/webhooks/newsletter/mock` with dedup SHA-256 payload hash
- Events: `bounce`, `complaint` → suppression list + consent audit row
- No fabricated delivery stats; stats from `newsletter_delivery_attempts` only