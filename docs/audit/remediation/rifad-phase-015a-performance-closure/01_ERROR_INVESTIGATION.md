# Prior load error investigation

## Root cause (legacy `rifad-015a-pg-load.mjs`)

| Issue | Effect |
|-------|--------|
| Cookie parsed as `mirbah.sid` | Dev cookie is `sid` — sessions never attached |
| Random `/api/v1/admin/monitoring/summary` on seller cookie | **403** RBAC |
| `!res.ok` counted as error | **401/403/429** inflated error rate to ~52% |
| Single IP for all workers | **429** on rate-limited paths |

## Closure harness

Role-separated mixes, valid `sid` + CSRF, `TRUST_PROXY=1` + per-worker `X-Forwarded-For`, taxonomy in JSON `byClass`.
