# Provider-independent pipeline

`validated request → auth → deterministic analytics → immutable snapshot (2.2) → financial reconciliation → PDF/XLSX/CSV → secure artifact storage → authorized download → audit metadata`.

Implementation: `server/admin/reports/` (`reportSnapshotBuilder`, `reportGenerators`, `reportService`, `reportJobStore`, `reportRoutes`).