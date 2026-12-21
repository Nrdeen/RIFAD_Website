# Synthetic deletion engine

- `PRIVACY_ACCOUNT_DELETION_WORKER=1` alone is **not** sufficient.
- Requires `PRIVACY_DELETION_EXECUTION_MODE=synthetic` and **no** `PRIVACY_LEGAL_HOLD=1`.
- Engine: `server/privacy/deletionEngine.ts` — rehearsal only.
