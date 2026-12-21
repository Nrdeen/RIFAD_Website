# Phase 03A — Session incident & Playwright correction plan

**Ticket:** MIRBAH-004A  
**Scope:** Analysis and plan only — **no session revocation**, no test execution.

## Session incident (`usr_synth_*` / `usr_test_*`)

### Current implementation (code truth)

| Layer | Behavior |
| --- | --- |
| `server/security/sessionIncident.ts` | Execute allowed only if `user.id` starts with `usr_synth_` or `usr_test_` (**prefix on id, not display name**) |
| `adminSecurityRoutes.ts` | Default `dryRun: true`; execute needs `SESSION_INCIDENT_EXECUTE` + `isSessionIncidentExecuteTarget` |
| `server/config.ts` | `SESSION_INCIDENT_TOOLS`, `SESSION_INCIDENT_EXECUTE` flags |
| `scripts/session-incident-cli.mjs` | Default preview (`--execute` opt-in); requires `MIRBAH_BASE_URL`, admin phone/password **via env** |
| `tests/helpers/isolatedMirbahHarness.ts` | Seeds `usr_synth_admin`, `usr_synth_incident_target` in **temp** `DATA_DIR` |
| `tests/unit/phase2-auth-security.test.ts` | Asserts id-prefix rules |

### Documentation drift (incident to correct)

| Document | Issue | Correction plan |
| --- | --- | --- |
| `docs/audit/remediation/phase-02/02_PHASE_02_AUTHORIZATION_MATRIX.md` | Mentions synthetic targets by **display names** (`Audit*`, `SYNTH*`) | Amend matrix to **id prefixes only**; mark display-name matching as **removed/never shipped** |
| Phase 02 report table row | Same legacy wording | Cross-link to `sessionIncident.ts` and Phase 02B matrix (already id-based) |

### Operator / safety corrections (next phase — code or docs)

1. **CLI guardrail:** Document that `session-incident-cli.mjs --execute` against `MIRBAH_BASE_URL` pointing at live `DATA_DIR` can revoke **only** `usr_synth_*`/`usr_test_*` users — still avoid aiming at production URL.
2. **Harness-only execute:** Keep `SESSION_INCIDENT_EXECUTE=true` only in `DEFAULT_ISOLATED_ENV` for tests, never in production `.env`.
3. **Preview on live users:** Allowed (dry-run); returns refs only — no full session ids (covered by unit tests).
4. **No revocation in 03A:** No POST with `dryRun: false` in this phase.

### Spec compliance checklist (session)

- [x] Execute gated by id prefix (code)
- [x] Production should keep execute disabled (config + phase 03 report)
- [ ] Doc matrix aligned with code (planned doc fix)
- [ ] Operator runbook for isolated rehearsal only (planned in Phase 04)

## Playwright: port 3002 vs isolated harness

### Defaults

| Component | Port behavior |
| --- | --- |
| `server/config.ts` | Default app port **3000** if unset; `APP_PORT` / `PORT` override |
| `docs/CHATGPT_FULL_SITE_VERIFICATION_AR.md` | Convention **3002** for local dev (`APP_PORT=3002`) |
| `tests/helpers/isolatedMirbahHarness.ts` | **`freeLoopbackPort()`** — dynamic port |
| `scripts/run-phase03-verification.mjs` | Dynamic port + `APP_BASE_URL` passed to Playwright |
| `scripts/playwright-phase03-auth.mjs` | **Requires** `APP_BASE_URL` (no 3002 fallback) |

### Hardcoded `3002` fallbacks (coexistence risk)

Scripts defaulting to `http://127.0.0.1:3002` when `APP_BASE_URL` unset:

- `playwright-mirbah-final-verify.mjs` (+ WebSocket fallback `ws://127.0.0.1:3002`)
- `capture-all-pages.mjs`, `capture-demo-screenshots.mjs`
- `playwright-admin-scroll-verify.mjs`
- `run-mirbah-final-verify.mjs`, `run-mirbah-client-demo.mjs`

**Failure mode:** Operator runs demo script while dev server on another port, or while `run-phase03-verification` holds a random port → **false failures** or hitting wrong instance.

### Correction plan (minimal, next implementation phase)

| Priority | Action |
| --- | --- |
| P1 | Remove 3002 defaults from operator scripts; require `APP_BASE_URL` (mirror `playwright-phase02b-smoke.mjs`) |
| P1 | Fix WebSocket URL in `playwright-mirbah-final-verify.mjs` to derive from `BASE` origin |
| P2 | Document: **one** convention — either always `APP_PORT=3002` for manual dev **or** always pass `APP_BASE_URL` for automation |
| P2 | Add preflight in `run-mirbah-*.mjs`: if `GET /api/v1/live` on BASE fails, exit with message |
| P3 | Keep `run-phase03-verification.mjs` as canonical Playwright driver (dynamic port) |

### Coexistence scenario

- **Manual dev** on 3002 + **tests** via harness: OK if tests use dynamic ports (default harness).
- **Two servers:** Avoid starting dev on 3002 while scripts assume 3002 without env — use explicit URLs.

## 03A outcome

- No Playwright runs (read-only analysis).
- No session execute/revoke.
- Plans above ready for approval before Phase 04 tooling edits.