# Rollback

Restore from `rollback-pre-edit/`:

- `server/ai/geminiProvider.ts`
- `src/components/AiAssistantWidget.tsx` (repo root copy path in rollback)
- Remove `geminiToolDeclarations.ts`, new tests, eval runner.

Integrity: `16_DATA_INTEGRITY_MANIFEST.before.json` → `17_DATA_INTEGRITY_MANIFEST.json`.