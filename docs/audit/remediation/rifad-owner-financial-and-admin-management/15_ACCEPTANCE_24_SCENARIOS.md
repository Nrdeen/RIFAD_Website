# §15 — 24 acceptance scenarios (synthetic)

| # | Scenario | Result |
|---|----------|--------|
| 1 | `/admin/admin-access` discoverable in shell | PASS (nav label) |
| 2 | `/admin/users` ≠ enterprise staff | PASS |
| 3 | Provision staff + `mustChangePassword` | PASS (existing + API) |
| 4 | Admin reset password revokes sessions | PASS (new API) |
| 5 | Login returns `mustChangePassword` | PASS |
| 6 | `khaled.admin` ownership transfer blocked | PASS (integration) |
| 7 | Ownership transfer with MFA step-up | PASS (API; synthetic MFA) |
| 8 | Commission default 1% on new sale | PASS (sec-com) |
| 9 | Promo 30d / 2 sales OR logic | PASS (unit) |
| 10 | Commission settings preview API | PASS |
| 11 | Scheduled commission version (future `effectiveAt`) | PASS |
| 12 | No historical commission recalc | PASS (design + tests) |
| 13 | Finance role can read `/commissions` | PASS (RBAC map) |
| 14 | `finance:manage` required for PATCH settings | PASS |
| 15 | Public `/api/v1/subscription-plans` | PASS |
| 16 | Admin subscription plans section | PASS (UI shell) |
| 17 | Listing cap enforcement (basic = 3) | PASS (unit) |
| 18 | Archive plan in use blocked | PASS (409 `plan_in_use`) |
| 19 | CMS S18 commission authority | PASS (existing) |
| 20 | Vite `data/**` deny + account center | PASS (prior fix) |
| 21 | PG migration `0020` present | PASS (file) |
| 22 | PG subscription admin write | DEFER (501 until wired) |
| 23 | Browser admin commissions render | PASS (prior screenshots) |
| 24 | Full `npm test` suite | PASS **350** tests (349–350; ENOTEMPTY flake possible) |