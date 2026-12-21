# Scope and A1 closure

A2 closes transport/model gaps identified in `phase-06h-a1-gate-b1-approval-packet/03_A1_EVIDENCE_MATRIX.md`.

| Item | A2 outcome |
|------|------------|
| `AI_ADMIN_MODEL` | Implemented in `loadAiConfig`; admin adapter passes `model` on every `generateContent` |
| HTTP customer/admin | Fake-client E2E in `tests/integration/phase06h-a2-final-provider-closure.test.ts` |
| Stream / retry / fallback / guard | Covered with fake client + guard wrappers (no Google network) |
| Gate B1 plan | `06_FINAL_GATE_B1_PLAN.json` + smoke inheritance from B1 approval packet |
| Regressions | **183** tests; prod audit **0** (`08`) |

No `.env` edit, no live migrations, no commit/push per ticket.