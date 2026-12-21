# Dependency audit (§4)

| Package | Role | xlsx? |
|---------|------|-------|
| exceljs ^4.4.0 | Admin report XLSX | **No** vulnerable xlsx |
| pdfkit ^0.21.0 | Admin report PDF | — |

`npm audit --omit=dev`: 8 findings (6 moderate, 2 high) — documented in `raw-logs/04_NPM_AUDIT.txt`. No `npm audit fix --force`.