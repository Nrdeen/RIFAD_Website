# Regression verification

| Gate | Result (2026-12-19 Istanbul) |
|------|-------------------------------|
| PG17 harness | **Fixed** — `node scripts/pg17-isolated-harness.mjs start` on **15433** |
| `npm test` (JSON + PG17) | **186/186** pass — see `07_REGRESSION_RESULTS.json` |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS (11 warnings) |
| `npm run build` | PASS |
| `npm audit --omit=dev` | **0** |
| 006I | **Untouched** |