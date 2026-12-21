# Monitoring data availability (§4)

**Principle:** unavailable metric ≠ zero. Rules skip `undefined` / `null` paths.

| Rule ID | Domain | Metric path | Source |
|---------|--------|-------------|--------|
| `open_reports_elevated` | security | `overview.reports.open` | `buildAdminAnalyticsSnapshot` → admin overview |
| `pending_listings_elevated` | marketplace | `overview.listings.pending` | same |
| `commission_pending_review` | financial | `commissions.pendingReview` | sample `repo.getAdminCommissions` (limit 50) — **signal only**, 04A unchanged |
| `published_listings_zero` | operational | `overview.listings.published` | same; fires only when value **exactly 0** |
| `rejected_listings_spike` | marketplace | `overview.listings.rejected` | same |
| `ai_metrics_partial` | ai_usage | `ai.partialMetricCount` | count of snapshot metrics with `partial` or `missing` status |

**Not invented:** no raw bodies, tokens, passwords, or synthetic HTTP telemetry.

**Gaps:** live provider cost metrics remain unavailable per 006C; rules do not coerce them to zero.