# Phase 04 — Browser verification

## Scope

Minimal UI change: promo banner copy in `src/lib/site-customization.ts` for OR/priority accuracy. Mark-sold / commission modals already send explicit `soldViaPlatform`.

## Automated

| Script | Result |
| --- | --- |
| `npm run build` | **PASS** |
| HTTP integration (`sec-com-regression.test.ts`) | **PASS** |
| `scripts/playwright-phase03-auth.mjs` (dynamic port) | **NOT RE-RUN** in Phase 04 window |
| Dedicated Playwright financial flow | **NOT ADDED** |

## Verdict

**PARTIAL** — financial correctness proven at API layer; no new Playwright financial spec in `scripts/`. Reuse `run-phase03-verification.mjs` + seller dashboard manual path for mark-sold when needed.