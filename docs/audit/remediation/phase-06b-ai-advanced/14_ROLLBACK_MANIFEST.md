# Rollback manifest

## Before-edit snapshots

| Path | Contents |
|------|----------|
| `rollback-pre-edit/server/ai/` | Full `server/ai` tree as captured at 006B start |
| `rollback-pre-edit/AiAssistantWidget.tsx` | Widget before optional structured UI |

## Restore procedure

1. Copy `rollback-pre-edit/server/ai/*` → `server/ai/` (overwrite).
2. If widget was changed, restore `rollback-pre-edit/AiAssistantWidget.tsx` → `src/components/AiAssistantWidget.tsx`.
3. Remove 006B-only files: `server/ai/knowledge/`, `server/ai/tools/registry.ts`, `conversationContext.ts`, `structuredResponse.ts`, new tests, eval generator.
4. Run `npm run typecheck` and `npm test`.

## Integrity

- Before: `13_DATA_INTEGRITY_MANIFEST.before.json`
- After: `13_DATA_INTEGRITY_MANIFEST.json` (package fingerprints unchanged)