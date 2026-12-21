# Phase 06 — Architecture / debt / lint

## Debt (documented, no wide refactors)

| Item | Note |
| --- | --- |
| Nested `finalproje/` tree | Duplicate admin/xlsx code — not root entrypoint |
| JSON storage locks | Postgres path is production target (Phase 03C) |
| AI guardrails patterns | Not a security boundary alone (audit plan) |
| `typescript-eslint` | Peer range `<6.1.0` blocks ESLint on TS 7 sources |

## Lint

| Script | Behavior |
| --- | --- |
| `typecheck` | `tsc --noEmit` (unchanged) |
| `lint:eslint` | ESLint 9 on Phase 06 harness `.mjs` only |
| `lint` | both |

No repo-wide Prettier/format sweep.

## Code touch

No business-logic edits beyond dependency manifests; **`acceptedOfferRow`** fix in `postgresRepository.ts` preserved (Phase 05A).