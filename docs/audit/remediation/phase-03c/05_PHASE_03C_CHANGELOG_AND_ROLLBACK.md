# Changelog and rollback — Phase 03C

## Rollback bundle (pre-edit)

`docs/audit/remediation/phase-03c/rollback-pre-edit/scripts/` — copies before 03C edits.

## Code/script changes (narrow)

| Area | Files |
| --- | --- |
| PG restore / rehearsal env | `run-phase03c-rehearsal.mjs`, `run-phase03b-rehearsal.mjs` |
| Drizzle through-0006 | `run-drizzle-migrate.ts` (`--through`) |
| JSON migrate reconcile | `migrate-json-to-pg.ts` (dry-run on non-empty when not truncating) |
| Synthetic seed | `seed-synthetic-store-json.mjs`, `seed-synthetic-store-json-core.ts` |
| Harness manifest dir | `pg17-isolated-harness.mjs` (`MIRBAH_HARNESS_DOC_DIR`) |
| Playwright auth flows | `playwright-phase03-auth.mjs`, `run-phase03-verification.mjs` |

Restore: copy files from `rollback-pre-edit/scripts/` over `scripts/`. No git deploy in scope.

## Acceptance suite (documented)

From repository root, with PG 17 binaries present and harness initialized:

```powershell
cd C:\Users\nrdan\Desktop\saudiproje-main
node scripts/pg17-isolated-harness.mjs preflight
# init once per disposable cluster:
# node scripts/pg17-isolated-harness.mjs init
node scripts/run-phase03c-rehearsal.mjs
$env:PHASE03C_SHOTS = "docs\audit\remediation\phase-03c\screenshots"
node scripts/run-phase03-verification.mjs
npm run typecheck
npm run lint
npm run test
npm run build
```

Harness env: load `mirbah-pg-isolated.env` from manifest for `npm test` when not invoked via rehearsal.