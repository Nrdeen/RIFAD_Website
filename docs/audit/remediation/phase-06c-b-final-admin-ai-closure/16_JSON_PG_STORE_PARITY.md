# JSON / PG store parity (admin conversations)

| Mode | Backend | File / table |
|------|---------|--------------|
| Dev JSON | `persistence: 'json'` | `admin-ai-conversations.json` |
| Production PG | `persistence: 'postgres'` | `admin_ai_conversation_records` |

Repository read paths unchanged; only conversation store backend differs. Marketplace `getAdminOverview` parity unchanged from 006C-A.