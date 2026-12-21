# Phase 03B — Authorization matrix (delta + test status)

Inherited: `../phase-02b/02_PHASE_02B_COMPLETE_AUTHORIZATION_MATRIX.md`.

| Route | Auth | 03B policy | Test status |
| --- | --- | --- | --- |
| `POST /api/v1/admin/security/session-incident` (dryRun=true) | `requireAdmin` | Preview allowed when tools enabled | **PASS** `phase2-security`, `phase2b-security` |
| Same (dryRun=false) | admin + isolated gate | Requires `SESSION_INCIDENT_ISOLATED` + allowlist ids; **blocked in prod** | **PASS** `phase2-security` (allowlist + prefix-only block + WS 4401) |
| `GET /api/v1/admin/security/session-summary` | `requireAdmin` | unchanged | **PASS** `phase2b-security` |
| Split stores APIs | per 03 | JSON dev / PG when configured | **PASS** `phase3-split-stores`, `phase3-postgres` |
| `GET /api/v1/ready` | public | exposes backends | **PASS** integration harness |
| Session incident CLI `--execute` | operator | loopback + `MIRBAH_SESSION_INCIDENT_ISOLATED=1` | **PASS** (static guards in script; no live execute run) |

Allowlist env: `SESSION_INCIDENT_EXECUTE_USER_IDS` (comma-separated). Prefixes `usr_synth_` / `usr_test_` **do not** grant execute.