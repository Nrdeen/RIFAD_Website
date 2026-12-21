# Phase 06 — Security regression spot-checks (§18 / audit plan)

Covered by existing **87** tests + harness (not re-opened as new features):

| Check | Evidence |
| --- | --- |
| `data/store.json` not public | Playwright phase06 `store_json_not_public` |
| Admin RBAC 401/403 | phase03c matrix tests |
| CSRF on mutations | auth integration tests |
| IDOR listings | phase03/05 tests |
| WebSocket origin | unit/integration |
| PATCH Sold / SEC-COM-01 | phase04a |
| AI guest / mock / global budget | sec-ai-phase05(a) |
| Bundle canary no `AIzaSy` | ai-assistant test |
| Commission 1% server-side | phase04a financial |

Phase 06 did **not** weaken these paths. `run-phase06-verification.mjs` re-runs 03c/04a/05/05a scripts.