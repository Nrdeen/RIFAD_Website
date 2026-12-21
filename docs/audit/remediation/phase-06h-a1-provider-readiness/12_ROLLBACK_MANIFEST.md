# Rollback manifest (pre-A1 edit set)

Revert or restore these paths to pre-006H-A1 state if provider wiring must be rolled back without Gate B.

| Path | SHA-256 (prefix) |
|------|------------------|
| `server.ts` | `EFE1A401FE852B17…` |
| `server/ai/geminiSharedTransport.ts` | `B7EF939A0EF27B0D…` |
| `server/ai/providerOutboundGuard.ts` | `A08A652928D83275…` |
| `server/ai/gateBEvaluationBudgetController.ts` | `CB01913D4E6166B2…` |
| `server/ai/service.ts` | `EB96FD1E811AE339…` |
| `server/ai/admin/adminService.ts` | `4C0A49FA15B11068…` |
| `tests/integration/phase06h-a1-provider-readiness.test.ts` | `FEB061C946EA5D95…` |
| `scripts/gate-a1-eval-runner.mjs` | `6F7190ADD94C8D15…` |
| `scripts/gate-a1-eval-runner-core.ts` | `49B896CF87DE84F0…` |
| `scripts/materialize-gate-a1-datasets.mjs` | `912B0ACAA436A3FB…` |
| `scripts/run-gate-a1-regression-gates.mjs` | `C0F0A15882023A44…` |

Full hashes captured at A1 completion on Desktop repo; no git commit required per ticket.

Removing A1: delete new scripts/test file and restore the six server modules + `server.ts` from VCS or backup.