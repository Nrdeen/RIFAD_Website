# Failure scenarios (synthetic)

| ID | Scenario | Fail-closed behavior |
|----|----------|----------------------|
| 014A-SEC-PROD-01 | `loadConfig` production + `STORAGE_BACKEND=json` | Throws |
| 014A-SEC-PROD-02 | `createAdminEnterpriseStore` json + `isProd:true` | Throws |

Not executed live: PG down, pool exhaustion, worker crash — covered by prior DR/012A docs; no silent JSON fallback in production config paths above.