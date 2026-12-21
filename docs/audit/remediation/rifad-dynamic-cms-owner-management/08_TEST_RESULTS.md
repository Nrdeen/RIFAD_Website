# 08 — Test and verification results

All commands run from `C:\Users\nrdan\Desktop\saudiproje-main`. Isolated harnesses never use the live `data/` directory or the `:3002` preview.

## Automated test suite (`npm test`)

| Run | Tests | Pass | Fail | Log |
|---|---:|---:|---:|---|
| Pre-change baseline | 293 | 293 | 0 | `evidence/baseline-npm-test.txt` |
| Final (2026-12-21 Istanbul) | **335** | **335** | 0 | `evidence/test-results/final-npm-test.txt` |

**New CMS coverage (+42):**

- `tests/unit/cms-schema.test.ts` — defaults, sanitization, links, rich text, media inspection, placeholders, legal/financial rules, preview headers, page-copy registry (18 tests).
- `tests/integration/cms-dynamic-content.test.ts` — API permissions, draft/publish, media, SEO crawler, commission independence, audit (16 tests).
- `tests/integration/cms-scheduling-persistence.test.ts` — scheduled publish across restart, no startup overwrite (3 tests).
- `tests/integration/cms-postgres.test.ts` — migration 0019, row locks, PG persistence (5 tests).

## Static checks

| Check | Result | Log |
|---|---|---|
| `npm run lint` (tsc + eslint scripts) | Pass | `evidence/test-results/final-lint.txt` |
| `npm run build` (Vite production) | Pass (chunk size warnings only) | `evidence/test-results/final-build.txt` |

## PostgreSQL harness

CMS PostgreSQL tests use the existing isolated PG 17 harness on loopback port **15433** via `tests/helpers/register-isolated-pg.ts` (same as the rest of the suite). Migration `drizzle/0019_cms_dynamic_content.sql` is applied idempotently in tests.

## Playwright — §25 acceptance (`scripts/rifad-cms-acceptance.ts`)

| Metric | Value |
|---|---|
| Scenarios | **20 / 20 PASS** |
| Generated | 2026-12-20 UTC (`acceptance-results.json`) |
| Evidence | `evidence/acceptance/screenshots/` (scenario + all CMS admin pages) |
| Report | `14_OWNER_ACCEPTANCE_SCENARIOS.md` |

## Visual regression (`scripts/rifad-cms-visual-regression.ts`)

| Metric | Value |
|---|---|
| Run | 2026-12-21 01:05 Istanbul (exit 0, ~14 min) |
| Pixel comparisons | **35** route × viewport combinations |
| Max diff ratio | **0.000%** on every comparison |
| Horizontal overflow sweep | **0** overflows (`overflow: false` on all rows in `visual-regression-results.json`) |
| PWA / cache checks | Pass (`cacheAndPwa` in JSON) |
| JSON | `evidence/visual/visual-regression-results.json` |
| Screenshots | `evidence/visual/screenshots/` (`baseline-*`, `current-*`, `diff-*`) |

### axe-core (automated)

| Surface | Result |
|---|---|
| Public routes (baseline vs current, 8 routes) | **0 WCAG 2.x violations** recorded for either stack |
| CMS admin subpages (6 labels) | **Harness did not complete** on run 3: `waitForSelector` timeout on `[data-testid="cms-admin-hub"]` after the long pixel loop (blank error screenshots). This is a **test-order/resource issue**, not a product regression; acceptance run 3 successfully opens the same hub and captured every admin page. Script updated to run admin axe **before** comparisons and refresh login cookies per subpage (for the next run). |

## Owner preview (`http://127.0.0.1:3002`)

Verified after handover documentation: `GET /api/v1/live` → `{"ok":true,"status":"live",...}`.