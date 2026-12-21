# Phase 07 — Admin & AI (mock-only)

## Admin

- Synthetic admin `0593100100` / `Synth-Admin-Pass12` from `seedSyntheticJsonStore`.
- Listing approve: PASS in matrix.
- Commission settings PATCH used for promo toggle (no production data).

## AI

- `AI_PROVIDER=mock`, `GEMINI_API_KEY` empty on harness.
- `GET /api/v1/ai/status` → mode `fallback`.
- `POST /api/v1/ai/chat` → 200 under guest-allowed policy.
- **Real Gemini:** لم يُختبر.