# Protected functionality checklist

| Area | Status |
|------|--------|
| Auth / RBAC / CSRF | Preserved (Playwright logs in via `/api/v1/auth/login`) |
| `api.ts` contracts | Unchanged |
| 006D–E reports & schedules | UI ported; tests pass |
| 006F monitoring engine | Section restored in nav; APIs intact |
| 006G decision intelligence | Section restored in nav; APIs intact |
| 006H A1/A2 server AI | No server.ts / adapter edits in 006I |
| Commissions 04A | Section ported; integration tests pass |
| 15 admin sections | **15/15** in nav + matrix |

See PRE `06_PROTECTED_FUNCTIONALITY.md` for detailed inventory.