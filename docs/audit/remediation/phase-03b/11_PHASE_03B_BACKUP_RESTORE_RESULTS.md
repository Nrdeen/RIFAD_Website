# Backup / restore rehearsal (disposable)

| Step | Tool | Result |
| --- | --- | --- |
| Backup | `pg_dump -Fc` via rehearsal script | **PASS** (~102874 bytes) |
| Restore | `pg_restore` to `*_restore_*` database | **PARTIAL** (exit code 1) |
| JSON backup | synthetic `store.json` copy only | **PASS** (no live file read for import) |

Dump path: under `%TEMP%\mirbah-pg17-*\rehearsal.dump` (ephemeral).