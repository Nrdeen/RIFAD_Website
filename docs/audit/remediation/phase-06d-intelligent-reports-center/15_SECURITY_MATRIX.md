# Security matrix (§19 summary)

| Case | Control |
|------|---------|
| Non-owner download | `openDownload` ownerKey match |
| Path traversal job id | hex id validation + resolved path under artifact root |
| CSV formula injection | `sanitizeSpreadsheetCell` / quoted cells |
| PG required in prod backend | fail-closed 503 (`admin_report_pg_*`) |
| Confirmation gate | `confirmed: true` required on create |
| Rate limit | 20 creates / hour / admin (in-memory) |