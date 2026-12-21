# Dual-assistant architecture (documentation only)

## Scope

- **Public widget assistant** (`AiAssistantWidget`): read-only marketplace + platform knowledge for guests and signed-in users.
- **Future admin copilot** (not implemented in 006B-A): would run on separate routes, separate tool registry, admin RBAC — **no endpoint or tools added in this phase**.

## Separation principles

| Layer | Public assistant | Admin copilot (future) |
|-------|------------------|-------------------------|
| Entry | `/api/v1/ai/*` widget | Not wired |
| Tools | `AI_READ_ONLY_TOOLS` (7) | Would exclude listing mutation; audit read |
| Knowledge | `platformKnowledge.v1.json` public/seller entries | Would add admin-only KB entries |
| Budget | User/IP + global provider (05A) | Would use separate quotas |

## 006B-A status

Architecture documented only per ticket — **no admin assistant implementation**.