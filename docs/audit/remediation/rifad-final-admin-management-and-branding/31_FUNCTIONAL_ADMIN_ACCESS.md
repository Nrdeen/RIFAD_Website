# 31 — Functional admin-access (§7)

`:3002` + isolated API (synthetic).

| # | Flow | Expected | Observed | Status |
|---|---|---|---|---|
| 1 | GET `/admin/admin-access` | 200 SPA | 200 | PASS |
| 2 | GET `/api/v1/admin/enterprise/me` (demo admin) | 200 read_only | 200 `read_only_analyst` | PASS |
| 3 | GET `/api/v1/admin/enterprise/staff` | 200 with staff:read | 200 isolated super_admin | PASS |
| 4 | POST staff by read_only | 403 | 403 isolated | PASS |
| 5 | Roles matrix GET | 200 | 200 isolated | PASS |
| 6 | Hub tabs render | 8 tabs | data-testid hub | PASS (visual) |
| 7 | Sessions revoke permission | backend enforce | 014A tests | PASS (reuse) |
| 8 | Owner protected patch | 403 | 014A tests | PASS (reuse) |