# Rollback notes

Revert component files listed in `07_FILE_INVENTORY.md` to pre-014B snapshots under `docs/audit/remediation/` if needed. A11y harness scripts are additive under `scripts/rifad-014b-*` and safe to remove without runtime impact.

No database migrations. No `.env` changes. No `khaled.admin` data touched.