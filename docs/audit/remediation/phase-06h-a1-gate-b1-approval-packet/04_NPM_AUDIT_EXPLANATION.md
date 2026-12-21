# npm audit explanation (read-only run 2026-12-18)

Commands (Desktop repo, no fixes applied):

| Command | Exit | Result |
|---------|------|--------|
| `npm audit --omit=dev` | **0** | `found 0 vulnerabilities` |
| `npm audit` | **1** | **4 moderate** |

## Findings (full tree)

| Advisory | Severity | Package chain | Prod vs dev |
|----------|----------|---------------|-------------|
| GHSA-67mh-4wv8-2f99 | moderate | `esbuild` ≤0.24.2 ← `@esbuild-kit/core-utils` ← `@esbuild-kit/esm-loader` ← **`drizzle-kit`** | **Dev only** |

npm suggests `npm audit fix --force` → `drizzle-kit@0.18.1` (breaking) — **not run**.

## Comparison to 006D-B baseline

| Phase | `npm audit --omit=dev` | `npm audit` (full) |
|-------|------------------------|---------------------|
| 006D-B after remediation | **0** | **4 moderate** (documented `09_DEV_AUDIT_HONEST_STATUS.md`) |
| 006H-A1 regression `18` | **0** | **1** (same finding, logged) |
| This packet (live read) | **0** | **1** |

## Did A1 introduce new issues?

**No** — A1 added server/scripts/docs/tests only; **`package.json` / lockfile unchanged** by A1 scope. Exit **1** on full audit is the **same longstanding dev-only esbuild** chain, not a production regression. Production gate remains **`npm audit --omit=dev` = 0**.