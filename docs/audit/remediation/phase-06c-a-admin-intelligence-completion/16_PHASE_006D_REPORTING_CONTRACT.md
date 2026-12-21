# Phase 006D reporting contract (documentation only)

Serializable inputs already produced by 006C-A (no 006D implementation in this phase):

## `AdminAnalyticsSnapshot`

- `period`: `today` | `7d` | `30d`
- `periodLabelRiyadh`: `{ start, end }` (labels; rollup semantics `partial` until BI)
- `domains`: `A`–`I` blocks with `AdminMetricReading[]`
- `metrics`: flat catalog instance with `status`: `available|zero|missing|partial|stale`
- `commissions`: sampled pipeline tally (`status` reflects sample cap 50)

## `AdminExecutiveBrief` v2

- `version: 2`, `sectionsV2[13]` with stable ids:
  `executive_headline`, `users_overview`, `seller_verification`, `listings_pipeline`, `moderation_queue`, `reports_status`, `community_comments`, `commissions_pipeline`, `audit_recent`, `ai_command_center`, `risk_signals`, `recommended_actions`, `coverage_gaps`
- Embeds full `snapshot` for PDF/Excel schedulers in 006D.

## HTTP surfaces for schedulers

- `GET /api/v1/admin/ai/analytics?period=`
- `POST /api/v1/admin/ai/brief` body `{ period }`

**006D must not mutate marketplace data via these endpoints** (read-only contract inherited from 006C).