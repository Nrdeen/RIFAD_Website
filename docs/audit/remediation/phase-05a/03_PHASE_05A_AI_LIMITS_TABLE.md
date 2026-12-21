# Phase 05A — AI limits (from `server/ai/config.ts`)

| Env variable | Default (dev) | Prod behavior | Implemented |
| --- | --- | --- | --- |
| `AI_ASSISTANT_ENABLED` | true | emergency 503 `ai_disabled` | **Yes** |
| `AI_ALLOW_GUEST` | true if non-prod | false default in prod | **Yes** |
| `AI_PROVIDER` | auto | mock→gemini coercion | **Yes** |
| `GEMINI_API_KEY` | empty | server-only | **Yes** |
| `AI_RATE_LIMIT_PER_MIN` | 10 | per actor burst | **Yes** |
| `AI_DAILY_USER_QUOTA` | 30 | authenticated daily | **Yes** |
| `AI_DAILY_IP_QUOTA` | 20 | guest daily (gid-scoped) | **Yes** |
| `AI_GLOBAL_DAILY_PROVIDER_QUOTA` | null (unlimited) | **required** when prod+key set | **Yes (05A)** |
| `AI_MAX_MESSAGE_LENGTH` | 600 | validate input | **Yes** |
| `AI_MAX_HISTORY_MESSAGES` | 8 | sanitize history | **Yes** |
| `AI_TIMEOUT_MS` | 55000 | provider deadline | **Yes** |
| `AI_MAX_ATTACHMENTS` | 4 | upload + resolve | **Yes** |
| `AI_MAX_IMAGE_BYTES` | 5 MiB | attachments | **Yes** |
| `AI_MAX_PDF_BYTES` | 10 MiB | attachments | **Yes** |
| `AI_MAX_AUDIO_BYTES` | 8 MiB | STT upload | **Yes** |
| `AI_ATTACHMENT_TTL_MS` | 24h | attachment store | **Yes** |
| `RATE_LIMIT_BACKEND` | memory/json | postgres in prod stack | **Yes** (app config) |

## Operator approval items

| Item | Action |
| --- | --- |
| Set `AI_GLOBAL_DAILY_PROVIDER_QUOTA` on OCI before enabling live Gemini | **Required** |
| Keep `AI_ALLOW_GUEST=false` on public prod | **Required** |
| Set `RATE_LIMIT_BACKEND=postgres` with multi-instance | **Required** |
| Google Cloud billing alerts (outside repo) | **Operator** |