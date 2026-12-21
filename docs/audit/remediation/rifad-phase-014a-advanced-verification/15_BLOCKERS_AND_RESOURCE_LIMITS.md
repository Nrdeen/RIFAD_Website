# Blockers & resource limits

**Blockers (non-gating for security):**
- A11y violation count **increased** under stricter scan (43→48); contrast/DL/duplicate-main require visual or layout phases (frozen).
- Load script capped at **concurrency 150** on 8 CPU / ~16 GB host — did not attempt 500 concurrent (owner spec “as resources allow”).

**Resource envelope:** see `11_LOAD_TIER_MEASUREMENTS.json` (`cpuCount`, `totalMemMb`, per-tier p95/p99).

**No production blockers** for enterprise security closure or test gate.