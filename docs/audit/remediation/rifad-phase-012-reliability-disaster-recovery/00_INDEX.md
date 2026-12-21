# RIFAD-012 — Reliability & disaster recovery

Deliverables 00–23 + **012A** appendices. **Verdict: PASS** (012A closed full PG restore via superuser disposable DB).

| Script | Purpose |
|--------|---------|
| `node scripts/rifad-012-pg-backup-rehearsal.mjs` | App-role backup + restore probe (historical BLOCKED) |
| `node scripts/rifad-012a-pg-full-restore-rehearsal.mjs` | **012A** full restore + verify + drop |
| `node scripts/rifad-012a-json-media-recovery.mjs` | Synthetic JSON/media copy recovery |
| `node scripts/rifad-012a-worker-shutdown.mjs` | SIGTERM shutdown on isolated port |
