# AI config discovery (§5) — no secret values

| Variable | Role | Notes |
|----------|------|--------|
| `GEMINI_API_KEY` | Provider credential | **Never logged**; sanitized if placeholder |
| `AI_PROVIDER` | `mock` / `auto` / `gemini` | Production disallows mock |
| `AI_MODEL` | Default `gemini-4-hydrogen` | Deprecated models remapped |
| `AI_ASSISTANT_ENABLED` | Customer assistant kill-switch | |
| `AI_ALLOW_GUEST` | Guest chat in non-prod | |
| `AI_RATE_LIMIT_PER_MIN` | Per-actor throttle | |
| `AI_DAILY_USER_QUOTA` / `AI_DAILY_IP_QUOTA` | Daily caps | |
| `AI_GLOBAL_DAILY_PROVIDER_QUOTA` | Shared provider budget | Admin + customer |
| `AI_TIMEOUT_MS` | Request timeout | |
| `AI_MAX_MESSAGE_LENGTH` | Input bound | |
| `AI_MAX_ATTACHMENTS` / `AI_MAX_*_BYTES` | Multimodal limits | |

**Gate A harness:** forces `AI_PROVIDER=mock`, clears `GEMINI_API_KEY` in child process, sets `MIRBAH_REAL_AI_GATE=A_BLOCKED` (documentation flag; child env only).