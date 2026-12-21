# RBAC verification

Per-case results: `03_ADVERSARIAL_SECURITY_MATRIX.json` (`014A-SEC-RBAC-01` … `04`).

| ID | Expectation | Result |
|----|-------------|--------|
| 014A-SEC-RBAC-01 | read_only cannot POST `/enterprise/staff` | 403 |
| 014A-SEC-RBAC-02 | super_admin GET `/enterprise/roles` | 200 |
| 014A-SEC-RBAC-03 | read_only cannot POST user suspend | 403 |
| 014A-SEC-RBAC-04 | buyer session blocked from admin | 403 |

Global middleware: `createAdminRbacMiddleware` on `/api/v1/admin/*`.