# Rollback Instructions

1. Confirm cwd: `Set-Location C:\Users\nrdan\Desktop\saudiproje-main`
2. Stop any local dev server you started for verification (e.g. `APP_PORT=3095`); **do not** stop owner port 3002 unless you own that process.
3. Restore from pre-reconciliation archive:
   - `docs/audit/remediation/rifad-auth-canonical-reconciliation/rollback-snapshots/pre-reconciliation-20261219-180341.zip`
4. Extract over the project tree **only** files you intend to revert (or full tree if catastrophic rollback). Archive excludes live secrets by design; it is a code snapshot.
5. Re-run `npm test` and compare `08_PROTECTED_FILES_HASH_COMPARISON.json` if verifying protected shells unchanged.

**Note:** This run did not use `git reset/checkout`. Disk backup zip is the primary rollback artifact.