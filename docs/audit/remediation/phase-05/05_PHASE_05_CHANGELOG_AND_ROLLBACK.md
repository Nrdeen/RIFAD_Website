# Phase 05 — Changelog and rollback

## Changed files (working tree — not committed per ticket)

- `server/ai/usageLimiter.ts` — async limits via shared `RateLimitStore`
- `server/ai/config.ts` — `allowGuestAi` / `AI_ALLOW_GUEST`
- `server/ai/types.ts` — `guestAccess`, `allowGuestAi`
- `server/ai/service.ts` — guest gate, shared store wiring, async status
- `server/ai/routes.ts` — gid-based quota key; async status
- `server.ts` — pass `rateLimitStore` into AI service
- `src/lib/api.ts`, `src/components/AiAssistantWidget.tsx` — guest login UX
- `tests/unit/ai-assistant.test.ts` (added)
- `tests/integration/sec-ai-phase05.test.ts` (added)
- `tests/helpers/aiTestRepo.ts` (added)
- `scripts/playwright-phase05-ai.mjs`, `scripts/run-phase05-verification.mjs` (added)

## Rollback

```powershell
$rb = "C:\Users\nrdan\Desktop\saudiproje-main\docs\audit\remediation\phase-05\rollback-pre-edit"
Copy-Item "$rb\server.ai.config.ts" "C:\Users\nrdan\Desktop\saudiproje-main\server\ai\config.ts" -Force
Copy-Item "$rb\server.ai.types.ts" "C:\Users\nrdan\Desktop\saudiproje-main\server\ai\types.ts" -Force
Copy-Item "$rb\server.ai.usageLimiter.ts" "C:\Users\nrdan\Desktop\saudiproje-main\server\ai\usageLimiter.ts" -Force
Copy-Item "$rb\server.ai.service.ts" "C:\Users\nrdan\Desktop\saudiproje-main\server\ai\service.ts" -Force
Copy-Item "$rb\server.ai.routes.ts" "C:\Users\nrdan\Desktop\saudiproje-main\server\ai\routes.ts" -Force
Copy-Item "$rb\server.ts" "C:\Users\nrdan\Desktop\saudiproje-main\server.ts" -Force
Copy-Item "$rb\src.components.AiAssistantWidget.tsx" "C:\Users\nrdan\Desktop\saudiproje-main\src\components\AiAssistantWidget.tsx" -Force
Copy-Item "$rb\src.lib.api.ts" "C:\Users\nrdan\Desktop\saudiproje-main\src\lib\api.ts" -Force
Remove-Item "C:\Users\nrdan\Desktop\saudiproje-main\tests\unit\ai-assistant.test.ts" -ErrorAction SilentlyContinue
Remove-Item "C:\Users\nrdan\Desktop\saudiproje-main\tests\integration\sec-ai-phase05.test.ts" -ErrorAction SilentlyContinue
```

File list: `rollback-pre-edit/ROLLBACK_FILE_LIST.txt`.