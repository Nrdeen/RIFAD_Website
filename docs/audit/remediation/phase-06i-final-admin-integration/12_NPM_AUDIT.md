# npm audit (006I)

| Command | Result |
|---------|--------|
| `npm audit --omit=dev` | **0 vulnerabilities** (exit 0) |
| `npm audit` (full) | exit **1** — moderate `esbuild` via dev tooling (same class as 006D-B / prior phases); **not** introduced by design lockfile merge |

No `npm audit fix`, no dependency downgrades from design repo.