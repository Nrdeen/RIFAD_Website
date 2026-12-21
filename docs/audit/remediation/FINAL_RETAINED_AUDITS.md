# RIFAD — Retained audit documentation (post-cleanup)

**Project:** `C:\Users\nrdan\Desktop\RIFAD` (junction → `saudiproje-main` until physical rename)  
**Date:** 2025-12-21 (Istanbul)

## Authoritative release packets (Desktop — do not overwrite)

| Artifact | Purpose |
|----------|---------|
| `RIFAD_FINAL_ACCEPTANCE_REVIEW.zip` | Final acceptance evidence |
| `RIFAD_PREDEPLOY_FINAL_HANDOVER.zip` | Predeploy master audit handover |
| `RIFAD_HISTORICAL_DEVELOPMENT_ARCHIVE.zip` | Recoverable legacy trees + bulky screenshots |

## In-repo indexes (text, no large screenshot trees)

- `docs/audit/remediation/rifad-final-predeployment-master-audit/00_INDEX.md` — gates A/B/C, journeys, test summary
- `docs/audit/remediation/rifad-final-design-integration/00_INDEX.md` — design/CMS integration closure
- `docs/audit/remediation/rifad-owner-financial-and-admin-management/` — owner/financial gaps
- `docs/audit/remediation/rifad-dynamic-cms-owner-management/00_INDEX.md` — CMS owner flows
- `docs/audit/remediation/CLEANUP_METRICS.json` — workspace size before/after cleanup

## Removed from workspace (recover via historical archive)

- `finalproje/` — duplicate legacy copy
- `rollback-snapshots/`
- `_marai_admin_design/` standalone tree
- Large screenshot/artifact subtrees under `docs/audit/remediation/*` (listed in archive manifest)

## Protected (never removed)

`data/store.json`, `.env`, `data/postgres`, migrations, lockfiles, `public/` CMS-referenced assets, live uploads.