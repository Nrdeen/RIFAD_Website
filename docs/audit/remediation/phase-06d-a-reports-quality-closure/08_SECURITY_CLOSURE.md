# Security closure (§8)

- `confirmed: true` does **not** skip intent validation (`phase06da` test).
- `createJob` still requires `confirmed === true` (existing 006D).
- Customer assistant: no report generation APIs (unchanged scope).
- PG fail-closed: unchanged from 006D (`AdminReportJobStore`).