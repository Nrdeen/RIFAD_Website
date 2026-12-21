# Data and API consistency

| Area | Original | Design preview |
|------|----------|----------------|
| Data source | Live `/api/v1/*` + store | `preview/mock/syntheticData.ts` |
| Admin AI chat | Persists conversations (PG/JSON) | In-memory mock responses |
| Reports list | Paginated API | Fixed mock array |
| Period engine (006CB) | `AdminPeriodQuery` on wire | Simplified mock periods |
| Types | `AdminSection` ×15 | `AdminSection` ×13 |

**Risk:** merging design `api.ts` or types **over** original would drop monitoring/decision APIs.

**Mitigation (006I):** cherry-pick components/CSS; run regression harness (183 tests) + admin Playwright after each section port.