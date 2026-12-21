# Test inventory

| Suite | Count | Notes |
|-------|-------|-------|
| Full `npm test` (PG17) | **175** | 170 baseline (006G) + **5** in `phase06h-a1-provider-readiness.test.ts` |
| H-001 | 2 | config error + fake transport chat |
| H-002/H-003 | 3 | budget + emergency + stop file |

All provider tests use **injected fake transport/client** — zero Google network I/O.