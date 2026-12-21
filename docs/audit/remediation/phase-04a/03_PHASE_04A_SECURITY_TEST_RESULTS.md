# Phase 04A — Security and acceptance test results

Date: Thursday 17 Dec 2026 (Europe/Istanbul).  
Root: `C:\Users\nrdan\Desktop\saudiproje-main`.

## Registered tests (preserved + additive)

| Suite | Phase 04 (baseline) | Phase 04A |
| --- | ---: | ---: |
| Total registered | 49 | **53** |
| Pass (JSON-only `npm test`) | 47 | **51** |
| Skip | 2 (`DATABASE_URL` unset) | 2 |
| Pass (with PG harness env) | — | **53** |
| Fail | 0 | **0** |

Phase 04’s **49** cases are preserved; **+4** cover partial sale HTTP, admin RBAC, financial precision unit, and non-blocking anomaly integration.

## Skipped tests root cause (47/2 vs 42/0)

| ID | File | Skip when | Fix |
| --- | --- | --- | --- |
| 1 | `phase3-postgres.test.ts` SEC-RATE-01 | `resolvePostgresConfigFromEnv` empty | Export harness `DATABASE_URL` |
| 2 | `phase3-postgres.test.ts` discovery probe | same | same |

Phase 04 added **+5** unit/integration SEC-COM tests (42→47 pass). The **2 skips** were never failures — PG env missing in default `npm test`.

## SEC-COM JSON (HTTP + state)

| Test | Codes / state | Result |
| --- | --- | --- |
| SEC-COM-01 PATCH Sold | 409, listing stays Published | PASS |
| SEC-COM-01 mark-sold | 200, 50 SAR commission on 5000 | PASS |
| SEC-COM-02 channel | 400 `accepted_offer_requires_platform_sale` | PASS |
| SEC-COM-02 anomaly amount | 200, `pending_payment`, `reviewNote` set | PASS |
| Partial sale | 200, Published qty 3, commission 20 | PASS |
| Admin commissions RBAC | 403 / 200 | PASS |

## PG

With isolated PG17 env: SEC-RATE-01 two-instance limiter **PASS**; discovery probe **PASS**; full `npm test` **53/53**, **0 skip**.

## Commands

```powershell
npm test
# PG acceptance (0 required skips):
$env:DATABASE_URL='<harness>'
npm test
node scripts/run-phase03c-rehearsal.mjs
```