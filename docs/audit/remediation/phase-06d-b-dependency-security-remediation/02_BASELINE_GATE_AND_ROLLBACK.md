# Baseline gate and rollback

## Rollback

Restore from `rollback-pre-edit/package.json` + `package-lock.json` (SHA256 in `15_DATA_INTEGRITY_MANIFEST.json`).

## Baseline (pre-edit)

| Gate | Result |
|------|--------|
| `npm audit --omit=dev` | 8 vulns (2 high, 6 moderate) — `03_PRODUCTION_AUDIT_BEFORE.json` |
| `npm test` (PG17, migrations 0008/0009) | **140/140** — `raw-logs/05_NPM_TEST_BASELINE_PG17.txt` |
| Pre XLSX matrix | `pre-xlsx-samples/` + `manifest.json` (16 files) |

Fingerprints before edit match PRE investigation `08_INTEGRITY_VERIFICATION.json`.