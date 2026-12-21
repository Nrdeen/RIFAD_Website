# Rollback manifest

Pre-edit copies: `rollback-pre-edit/server/ai/admin/*`, `rollback-pre-edit/AdminAiCommandCenterSection.tsx`.

Restore those paths and revert `server.ts` admin service `dataDir` wiring to return to 006C-only surface.