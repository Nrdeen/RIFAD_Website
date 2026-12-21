# §7 Data protection re-verify (2026-12-21, Istanbul)

| Control | Status |
|---------|--------|
| HTTP `GET /data/*` (store.json, backups, encoded paths) | **PASS** — `tests/integration/phase1-security.test.ts` |
| Vite `@fs` / `fs.deny` scoped to repo `data/**` only | **PASS** — account center modules under `src/.../catalog/` |
| `admin-enterprise-security.json` not web-served | **PASS** — same path guards |
| Account Center routes | **PASS** — `rifad-account-center-profile-e2e.test.ts` |
| Production static branch | **PASS** — phase1 production static test |
| `.env` / `dev-postgres` | **REVIEW** — read-only; no auto-restore, no live edits this task |

No automatic restore of `store.json` or financial tables was performed.