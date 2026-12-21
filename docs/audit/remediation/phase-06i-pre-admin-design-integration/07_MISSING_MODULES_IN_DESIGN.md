# Missing modules in design export

| Original file / section | In design? |
|-------------------------|------------|
| `AdminMonitoringSection.tsx` | **No** |
| `AdminDecisionIntelligenceSection.tsx` | **No** |
| `monitoring-risk` nav + routing | **No** |
| `decision-intelligence` nav + routing | **No** |
| Server `server/admin/*` (all) | **No** (expected) |
| Real `src/lib/api.ts` | Replaced by `preview/mock/api.ts` in preview build |

## Present in both (styling may differ)

Listings, catalog, users, verification, moderation, commissions, content, design studio, inquiries, audit, ai-command, intelligent-reports, marai shell (line count differs — see `03`).