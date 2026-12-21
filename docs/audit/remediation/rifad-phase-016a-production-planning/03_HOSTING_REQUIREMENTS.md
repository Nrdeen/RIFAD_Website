# 03 — Hosting requirements (A / B / C)

**Estimates only** — marked *estimate*; local load tests (RIFAD-015) used synthetic data on loopback, not production traffic proof.

## Workload assumptions

- Marketplace SPA + API + WebSockets on one Node process (workers colocated).
- PostgreSQL primary store; object storage for media at scale.
- Peak concurrent users **low hundreds** initial; admin AI + newsletter bursts occasional.
- AI: **gemini-3.5-flash-lite** free-tier quotas (shared outbound caps in code).

## Tier A — Minimum viable (*estimate*)

| Resource | Spec |
|----------|------|
| Compute | 1× **2 vCPU / 4 GB RAM** VM (or 2 OCPU ARM equivalent) |
| Disk | **40 GB** SSD (OS + app + local report scratch + logs) |
| Database | Managed **Postgres** smallest tier (1 vCPU, 10–20 GB) |
| Object storage | Optional at launch if media stays local — **not recommended** for prod |
| Backup | Daily DB snapshot + weekly config export |

**Monthly *estimate*:** **$35–$80** (single small VM + cheapest managed PG, region-dependent).

**Limits:** Single-node; newsletter/report workers share CPU; no HA.

## Tier B — Recommended initial launch (*estimate*)

| Resource | Spec |
|----------|------|
| Compute | 1× **4 vCPU / 8 GB RAM** (Docker image sets 768 MB old-space — headroom for peaks) |
| Database | Managed PG **2 vCPU / 20–40 GB**, PITR enabled |
| Media | S3-compatible bucket (R2/S3) via `MEDIA_*` |
| Edge | CDN + reverse proxy (TLS termination) |
| Backup | Daily automated PG + object versioning |

**Evidence hint:** RIFAD-015 overview API p95 **&lt;150 ms** on isolated PG at modest subscriber counts (`rifad-phase-015b-final-acceptance/04_OVERVIEW_PERF.json`) — suggests API layer is light vs DB/media.

**Monthly *estimate*:** **$120–$250** (VM + PG + storage + egress/CDN).

## Tier C — Future scale (*estimate*)

| Resource | Spec |
|----------|------|
| App | 2+ instances behind load balancer; sticky sessions or shared WS strategy required |
| Database | PG primary + read replica; `RATE_LIMIT_BACKEND=postgres` |
| Media | Dedicated bucket + CDN |
| Workers | Split newsletter/report workers to second service or queue |
| Observability | Central logs, metrics, alerting |

**Monthly *estimate*:** **$400–$1,200+** depending on traffic and AI volume.

## Scaling triggers

- Sustained CPU **&gt;70%** on app node during business hours.
- PG connections near `PG_POOL_MAX`.
- Newsletter queue depth growth (claim/send lag).
- Media egress dominates bill.