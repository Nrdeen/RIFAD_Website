# 30 — Evidence reconciliation (owner §30)

## Test count: 358 summary vs raw

| Source | Count | Match |
|--------|-------|-------|
| Summary line in raw log | 358 pass | Yes |
| `rifad-owner-financial/evidence/npm-test-358.txt` | 358 | Yes — same baseline, re-run confirms |

## PG subscription 501 history

| Era | Behavior |
|-----|----------|
| Earlier owner-financial pass | PG admin plan PATCH returned **501** (stub) |
| Current tree | **Implemented** — `rifad-owner-financial-pg.test.ts` asserts 200 PATCH + commission versions |

Reconciliation: prior zip/docs may say PARTIAL/501; **this predeploy audit treats PG subscription writes as PASS** on isolated harness only.

## EN / AR screenshots

| Set | Location |
|-----|----------|
| Admin financial AR/EN | `../rifad-owner-financial-and-admin-management/evidence/browser/screenshots/` |
| CMS acceptance | `../rifad-dynamic-cms-owner-management/evidence/acceptance/screenshots/` |

Indexed in handover zip manifest; no credentials in images.

## dev-postgres / `.env`

| Item | Status |
|------|--------|
| `dev-postgres.ts` | **Not started** this audit |
| `.env` | **Not modified** (read-only integrity note from prior closure still applies) |
| Accidental past `dev-postgres` | See `../rifad-final-admin-management-and-branding/30_ACCEPTANCE_CLOSURE_FINAL.md` — owner may inspect `data/postgres` locally |

## Preview :3002 vs codebase

| Issue | Resolution |
|-------|------------|
| `/api/v1/subscription-plans` 404 on long-lived preview | **Restarted** dev server to load routes from current `server.ts` — documented as DEF-001 |

## Prior archives

| Zip | Role |
|-----|------|
| `RIFAD_FINAL_ACCEPTANCE_REVIEW.zip` | Preserved (not overwritten) |
| `RIFAD_PREDEPLOY_FINAL_HANDOVER.zip` | **New** this audit |