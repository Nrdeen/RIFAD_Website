# §3 baseline gate

| Check | Result |
|-------|--------|
| Fresh PG17 + migrate | `harness-manifest.json` in this folder |
| `npm test` | **116/116 PASS**, 0 fail (PG17 env loaded) |
| Security regression | No weakening of public AI guardrails; admin routes behind `requireAdmin` |

**Abort rule:** baseline fail → stop (not triggered).