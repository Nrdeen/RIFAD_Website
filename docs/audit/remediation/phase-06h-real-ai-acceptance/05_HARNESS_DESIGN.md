# Harness design (§6)

## Principles
- **Loopback only** (`127.0.0.1`, ephemeral port).
- **Disposable JSON store** via `seedSyntheticJsonStore` (no live `data/` or production `.env`).
- **Mock provider only** in Gate A; outbound Google API blocked by absent key + explicit `AI_PROVIDER=mock`.
- **Sanitized logs** — harness output JSON lists steps/status only, no prompts with PII, no keys.

## Entrypoint
`scripts/gate-a-real-ai-acceptance-harness.mjs`

Steps:
1. Refuse parent env if `GEMINI_API_KEY` set unless `MIRBAH_GATE_A_FORCE=1` (still mocks child).
2. Seed synthetic store → spawn `server.ts` → `/api/v1/live`.
3. `GET /api/v1/ai/status` (customer).
4. Admin login → `GET /api/v1/admin/ai/status`.
5. `POST /api/v1/ai/chat` mock reply (CSRF-bound session).

Artifact: `artifacts/gate-a-harness-dry-run.json`

## Gate B extensions (planned, not built here)
- PG17 disposable DB option for persistence paths.
- Per-case eval runner with token accounting and hard stop file.
- Redaction pass on all transcripts before write.