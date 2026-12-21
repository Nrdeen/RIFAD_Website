# 19 — Newsletter API verification

Base: `/api/v1/admin/newsletter/*` · Gate: enterprise `reports:read` (see `adminRoutePermissions.ts`).

## Modules ↔ endpoints

| UI tab | APIs |
|---|---|
| Overview | `GET /overview`, `GET /recipients/count` |
| Subscribers | `GET /subscribers`, `GET /subscribers/consent`, export CSV/XLSX |
| Campaigns | `GET/POST /campaigns`, `PUT /campaigns/:id`, send/schedule/cancel |
| Templates | `GET/POST /templates` |
| Delivery | `GET /deliveries` |
| Settings | fields from `overview` (provider, worker flags) |

## Automated checks

```text
npx tsx --import ./tests/helpers/register-isolated-pg.ts --test tests/integration/newsletter-admin-stability.test.ts
npx tsx --import ./tests/helpers/register-isolated-pg.ts --test tests/integration/rifad-015b-final-overview-regression.test.ts
npx tsx --import ./tests/helpers/register-isolated-pg.ts --test tests/integration/rifad-015b-final-e2e-journey.test.ts
```

| Test | Result |
|---|---|
| Concurrent triple burst (6 endpoints × 3) | All `< 500`, no 429 |
| Buyer on overview | **403** |
| 015B overview never 500 | Existing suite PASS |

## Live preview (`:3002`)

Demo admin session (`0598880103`) — all overview/campaign/subscriber GETs **200** after RBAC path fix (Dec 2021).

Provider: **mock** in dev; no real ESP sends.