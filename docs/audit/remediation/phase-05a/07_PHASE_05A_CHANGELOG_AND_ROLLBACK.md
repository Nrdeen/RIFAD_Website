# Phase 05A — Changelog and rollback

## Rollback bundle

`docs/audit/remediation/phase-05a/rollback-pre-edit/` (pre-05A copies).

```powershell
$rb = "C:\Users\nrdan\Desktop\saudiproje-main\docs\audit\remediation\phase-05a\rollback-pre-edit"
$root = "C:\Users\nrdan\Desktop\saudiproje-main"
Copy-Item "$rb\server.ai.config.ts" "$root\server\ai\config.ts" -Force
Copy-Item "$rb\server.ai.types.ts" "$root\server\ai\types.ts" -Force
Copy-Item "$rb\server.ai.usageLimiter.ts" "$root\server\ai\usageLimiter.ts" -Force
Copy-Item "$rb\server.ai.service.ts" "$root\server\ai\service.ts" -Force
Remove-Item "$root\server\ai\globalProviderBudget.ts" -Force -ErrorAction SilentlyContinue
Remove-Item "$root\tests\integration\sec-ai-phase05a.test.ts" -Force -ErrorAction SilentlyContinue
```

Restore `postgresRepository.ts` from git if the `acceptedOfferRow` fix should be reverted separately.

## New in 05A only

- `server/ai/globalProviderBudget.ts`
- `tests/integration/sec-ai-phase05a.test.ts`
- `scripts/run-phase05a-*.mjs`, `playwright-phase05a-ai.mjs`