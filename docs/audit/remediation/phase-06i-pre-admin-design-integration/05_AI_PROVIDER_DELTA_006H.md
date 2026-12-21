# AI / provider delta — 006H A1/A2 vs design

| Topic | Original (post A2) | Design export |
|-------|-------------------|---------------|
| `AI_MODEL` / `AI_ADMIN_MODEL` | Server `loadAiConfig`; admin adapter passes `model` | N/A (preview mock); client may still list Gemini in deps |
| Admin AI HTTP | `/api/v1/admin/ai/*` live + PG persistence | Mock `adminAi*` in `preview/mock/api.ts` — synthetic chat/brief |
| Customer AI | Not admin scope | Not in admin preview |
| Provider guard / budget | Server-only (A1/A2) | **Absent** — expected for UI-only export |
| Gate B1 readiness | Documented on original | **No** — design is pre-integration |

**Integration rule:** merge design **shell + section JSX/CSS only**; never replace server AI wiring or env from design clone.