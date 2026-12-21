# Load observability (015A)

- **Backend:** disposable PG17 (`C:\Users\nrdan\AppData\Local\Temp\mirbah-pg17-a6c7f85c\mirbah-pg-isolated.env`).
- **Metrics per run:** p50/p95/p99, throughput, error rate in `04_LOAD_PG_MEDIUM_LARGE.json`.
- **CPU/mem:** host snapshot at start; heap delta in JSON.
- **Slow queries / EXPLAIN:** not captured live (no pg_stat_statements on harness); listing browse uses indexed pagination from prior migrations.
- **Pool:** default server pool against isolated DB; no production pool tuning applied.
