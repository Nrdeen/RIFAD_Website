# Regression gates (H-006)

Runner: `scripts/run-gate-a1-regression-gates.mjs` → `18_VERIFICATION_RESULTS.json`.

| Gate | Purpose |
|------|---------|
| `npm run typecheck` | TS product + runner core |
| `npm run lint` | eslint scripts + typecheck alias |
| `npm run build` | production bundle |
| `npm test` | PG17 harness (**175** pass: 170 baseline + 5 A1) |
| `npm audit --omit=dev` | **prod audit — must be 0** |
| `npm audit` | full tree (logged; dev advisories may fail) |
| `gate-a1-eval-runner.mjs` | H-010 |
| `gate-a-real-ai-acceptance-harness.mjs` | Gate A mock loopback |

**Pass criterion (`ok: true`):** all gates except full `npm audit` exit 0; prod audit exit 0.

Data integrity fingerprints for materialized JSON: `15_DATA_LINEAGE_AND_INTEGRITY.md`.