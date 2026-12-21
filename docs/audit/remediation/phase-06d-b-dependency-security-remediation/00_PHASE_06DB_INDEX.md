# MIRBAH-006D-B — dependency security remediation index

| Doc | Purpose |
|-----|---------|
| `01_IMPLEMENTATION_REPORT_AR.md` | Arabic implementation summary |
| `02_BASELINE_GATE_AND_ROLLBACK.md` | Rollback + 140 baseline + pre-XLSX |
| `03_PRODUCTION_AUDIT_BEFORE.json` | PRE repro (`npm audit --omit=dev`) |
| `04_PRODUCTION_AUDIT_AFTER.json` | Post-remediation prod audit **0** findings |
| `05_FULL_AUDIT_AFTER.json` | Full tree (dev esbuild/drizzle-kit moderate remains) |
| `06_OVERRIDE_VERIFICATION.md` | Patched versions + advisories closed |
| `07_EXCEL_REGRESSION_MATRIX.md` | 8 report types × ar/en XLSX |
| `08_CROSS_FORMAT_AND_SECURITY.md` | PDF/CSV/XLSX + formula injection unchanged |
| `09_DEV_AUDIT_HONEST_STATUS.md` | Why 4 dev moderates are out of scope |
| `10_ISOLATED_PROD_CI.md` | Clean `npm ci --omit=dev` audit |
| `11_PLAYWRIGHT_REPORTS_UI.md` | Admin viewports ar/en |
| `12_UI_CSS_IMPACT.md` | No UI/CSS changes |
| `13_PRE_POST_XLSX_COMPARE.md` | Logical parity vs binary SHA drift |
| `14_CHANGED_FILES_LIST.md` | Repo touch list |
| `15_DATA_INTEGRITY_MANIFEST.json` | SHA256 before/after |
| `16_COORDINATOR_SECTION_AR.md` | Ticket §16 Arabic |
| `17_VERIFICATION_RESULTS.json` | Machine verdict |
| `18_COORDINATOR_SUMMARY_AR.md` | Coordinator roll-up |

Folders: `pre-xlsx-samples/`, `post-xlsx-samples/`, `rollback-pre-edit/`, `raw-logs/`, `screenshots/`, `isolated-prod-ci/` (manifest only; `node_modules` stripped from docs tree).

Pre-read: `../phase-06d-b-pre-dependency-investigation/`.