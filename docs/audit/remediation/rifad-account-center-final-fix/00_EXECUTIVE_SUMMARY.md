# RIFAD — Account dropdown + blank `/profile` fix

**Date:** 2026-12-21 (Europe/Istanbul)  
**Preview:** http://127.0.0.1:3002 (`STORAGE_BACKEND=json` session override for local preview; live `.env` not modified)

## Verdicts

| Task | Verdict |
|------|---------|
| 1 — Header account dropdown simplified | **PASS** |
| 2 — Blank `/profile` fixed | **PASS** (Playwright: `account-center-root` + profile section) |
| 3 — Account Center routes (demo admin) | **PASS** (11-route matrix JSON in `evidence/`) |
| 4 — Regression tests | **PASS** — **344/344** `npm test` |
| 5 — PG / `.env` integrity (read-only) | **REVIEW** — embedded `data/postgres` present from prior `dev-postgres`; `.env` still `STORAGE_BACKEND=postgres` |
| 6 — Evidence | This folder + updated `RIFAD_FINAL_ACCEPTANCE_REVIEW.zip` |

## Root cause (profile blank)

Vite `server.fs.deny` used `**/data/**`, which blocked `src/components/accountCenter/data/*.ts`. Lazy-loaded `AccountCenterView` then failed module graph resolution (404 on format/labels/subscriptionCatalog). **Fix:** moved modules to `accountCenter/catalog/` and narrowed deny to repository `data/**` only; `App.tsx` passes `requestedTab ?? activeDashboardTab`.

## Files touched (summary)

- `vite.config.ts`, `server.ts` — fs deny scope  
- `src/components/accountCenter/catalog/*` (moved from `data/`)  
- Account center page imports → `../catalog/`  
- `src/components/Header.tsx` — dropdown items  
- `src/App.tsx` — tab fallback  
- Tests: `rifad-account-center-header-vite.test.ts`, `rifad-account-center-profile-e2e.test.ts`, `post-login-celebim.test.ts`  
- Scripts: `rifad-account-center-verify.ts`, `probe-profile-blank.ts`