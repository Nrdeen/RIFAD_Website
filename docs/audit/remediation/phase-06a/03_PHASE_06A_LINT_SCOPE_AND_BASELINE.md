# Phase 06A — ESLint scope and baseline

## Intended in-scope (ticket)

| Globs | Engine | Status |
| --- | --- | --- |
| `src/**/*.ts(x)` | typescript-eslint type-aware | **BLOCKED** (peer TS7) |
| `server/**/*.ts`, `server.ts` | same | **BLOCKED** |
| `vite.config.ts` | same | **BLOCKED** |
| `tests/**/*.ts` | same | **BLOCKED** |
| `scripts/**/*.mjs` | ESLint recommended + `globals.node` | **ACTIVE** |

Type checking for TS sources: **`npm run lint:typecheck`** (`tsc --noEmit`) — syntax + types, not ESLint rules.

## Baseline (before fixes, all scripts)

Artifact: `artifacts/eslint-baseline-all-scripts.json`

| Metric | Count |
| --- | ---: |
| Errors | 5 |
| Warnings | 9 |

Rules (errors): `no-dupe-keys` (2), `no-undef` (3).  
Modules with errors: `run-phase05a-playwright.mjs`, `playwright-phase05a-ai.mjs`, `playwright-admin-scroll-verify.mjs`.

## After narrow fixes

| Errors | Warnings |
| ---: | ---: |
| 0 | 9 |

Fixes: remove duplicate env keys (05a playwright), drop unused `execFileSync`, Playwright `no-undef` policy for `scripts/playwright-*.mjs` (browser `evaluate` bodies).

Warnings left in **non-phase-harness** demo scripts (unused vars) — not mass-fixed per ticket.