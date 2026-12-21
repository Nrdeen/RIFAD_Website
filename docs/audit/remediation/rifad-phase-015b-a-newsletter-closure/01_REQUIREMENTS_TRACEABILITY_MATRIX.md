# Requirements traceability (015B → 015B-A)

| ID | Requirement | Verdict | Evidence |
|----|-------------|---------|----------|
| B1 | Double opt-in + consent | PASS | `rifad-015b-newsletter.test.ts` |
| B2 | Admin overview DB metrics | PASS | `overviewMetrics()` + SQL aggregates |
| B3 | Subscriber search/page/filter | PASS | `listSubscribersPaged` |
| B4 | Consent history | PASS | `GET .../subscribers/consent` |
| B5 | Export CSV/XLSX | PASS | export routes + exceljs |
| B6 | Campaign CRUD/send | PARTIAL | draft + send + schedule; full rich editor PARTIAL |
| B7 | Scheduled send (Riyadh) | PASS | `scheduleCampaign` + `riyadhSchedule.ts` |
| B8 | Durable queue worker | PASS | `0018` + `sendWorker.ts` (disabled by default) |
| B9 | Mock provider only dev/test | PASS | `resolveMarketingEmailTransport` |
| B10 | Real ESP | BLOCKED | scorecard |
| B11 | Webhook bounce/complaint | PASS | `POST /api/v1/webhooks/newsletter/mock` |
| B12 | List-Unsubscribe, no GET unsub | PASS | GET preview / POST mutate |
| B13 | No tracking pixels | PASS | not implemented |
| B14 | Security RBAC/CSRF/rate | PASS | existing + newsletter limiter |
| B15 | PG migration additive | PASS | 0017 + 0018 |
| B16 | Responsive screenshots | PARTIAL | plan in `08_`; UI delta small (XLSX link) |
| B17 | 015A perf closure ref | PASS | `12_015A_PERFORMANCE_REFERENCE.md` |