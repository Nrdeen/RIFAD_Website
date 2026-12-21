# Monitoring & decision styling (006F/006G)

Design repo had **no** equivalents. Product components retained:

- All `api.adminMonitoring*` / `api.adminDecision*` calls
- Test IDs: `admin-monitoring-risk-center`, `admin-decision-intelligence-center`

Visual: local `StatCard` / `Card` helpers use `mirbah-card` class (inherits enterprise shadow/border from scoped CSS). No synthetic KPI injection.