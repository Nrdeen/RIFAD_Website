# Cross-format and security regression

- **PDF / CSV / XLSX** from same snapshot: `phase06d snapshot and exports` test — pass after remediation.
- **CSV formula injection:** `phase06d` + `phase06da` — unchanged.
- **Admin report auth / path traversal / confirmation:** `phase06d admin reports service` — unchanged.
- **Postgres fail-closed jobs:** migration **0009** — unchanged.
- **No** `xlsx` npm package; **no** live Gemini; **no** financial rate logic edits.