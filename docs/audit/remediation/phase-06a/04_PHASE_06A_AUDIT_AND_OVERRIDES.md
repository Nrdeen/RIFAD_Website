# Phase 06A — Audit and overrides

Fresh JSON: `artifacts/audit-full.json`, `artifacts/audit-prod.json`.

| Scope | Result |
| --- | --- |
| `npm audit` (full) | 4 **moderate** (esbuild ≤0.24.2 via `@esbuild-kit/core-utils` → drizzle-kit) |
| `npm audit --omit=dev` | **0 vulnerabilities** |

## Overrides (unchanged from Phase 06, verified)

```json
"cross-spawn": "^7.1.1"  → installed 7.1.2
"esbuild": "0.25.12"
"@esbuild-kit/core-utils": { "esbuild": "0.25.12" }
"tsx": { "esbuild": "0.25.12" }
```

## Why esbuild 0.18 may still appear

`drizzle-kit` → `@esbuild-kit/esm-loader` → `@esbuild-kit/core-utils` declares `esbuild ~0.18.20`; npm may still materialize `node_modules/@esbuild-kit/core-utils/node_modules/esbuild@0.18.20` (reported **invalid** vs override but audit scanner reads it). Runtime CLI uses top-level **0.25.12** for vite/drizzle-kit direct edges.

**Not fixed via** `npm audit fix --force` (would install drizzle-kit 0.18.1).

## Compatibility spot-check

| Check | Exit |
| --- | ---: |
| `npm run build` (Vite) | 0 |
| `npm test` PG17 | 0 |
| `run-phase03c-rehearsal.mjs` | 0 |
| argon2 / cross-env Windows postinstall | OK on this machine |