# Emergency stop (H-003)

Implemented in `createProviderOutboundGuard` (`server/ai/providerOutboundGuard.ts`).

| Mechanism | Default | Behavior |
|-----------|---------|----------|
| `MIRBAH_PROVIDER_EMERGENCY_STOP=true` | unset | Blocks **all** outbound `reserve()` → `ProviderEmergencyStopError` |
| Stop file | `data/.real-ai-gate-b-stop` | If file exists, same block |
| `MIRBAH_EMERGENCY_STOP_FILE` | optional | Overrides stop file path |

Stop is evaluated **before** budget reservation and before any network call.

Tests: unit cases in `phase06h-a1-provider-readiness.test.ts` (in-memory stop file).

**Gate B:** Owner must enable stop + budget explicitly; defaults leave production path unchanged when eval flags are off.