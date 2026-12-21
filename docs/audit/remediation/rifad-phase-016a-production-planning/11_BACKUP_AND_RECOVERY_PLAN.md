# 11 — Backup & recovery plan (draft)

## PostgreSQL (primary)

| Item | Recommendation |
|------|----------------|
| Frequency | Daily automated snapshots + PITR if provider supports |
| Retention | 7–30 days minimum; align with compliance |
| Test restore | Quarterly restore drill to staging |
| Scope | Full DB including newsletter, sessions, audit tables |

## Object media

| Item | Recommendation |
|------|----------------|
| Versioning | Enable on bucket |
| Lifecycle | Transition old listing media per owner policy |
| Cross-region | Optional for Tier C |

## Application state

| Item | Recommendation |
|------|----------------|
| `dist/` + image tag | Reproducible from git commit |
| Site customization | In DB when on postgres — covered by PG backup |
| Report artifacts | Regenerable; optional periodic archive of `reportArtifactStore` path |
| **B2 ledgers** | Audit evidence — archive read-only copy outside app DATA_DIR |

## RTO/RPO (*owner targets*)

| | Draft |
|---|-------|
| RPO | 24h (daily snapshot) or better with PITR |
| RTO | 4–8h single-node rebuild + restore |

## Incident

- Document runbook: restore PG → run migrations if needed → deploy known-good image → verify `/api/v1/health`.