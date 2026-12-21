# Baseline and regression (§22)

| Gate | Result |
|------|--------|
| `npm test` PG17 harness | **170/170** |
| `npm audit --omit=dev` | **0** |
| `npm run typecheck` | exit 0 (unchanged product code in Gate A) |
| Migrations | through **0012** (unchanged) |

Gate A adds **harness script only** — no new integration tests; baseline count preserved.