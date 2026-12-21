# Capability inventory

| Surface | Path | Mutating |
|---------|------|----------|
| Public assistant (preserved) | `/api/v1/ai/*` | No |
| Admin command center | `/api/v1/admin/ai/status`, `/brief`, `/chat` | No |
| Admin UI | `AdminSection: ai-command` in `MaraiAdminShell` | No |
| Executive brief | Deterministic `buildDeterministicExecutiveBrief` | No |