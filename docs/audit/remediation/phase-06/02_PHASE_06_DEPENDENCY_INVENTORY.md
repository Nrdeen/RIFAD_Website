# Phase 06 — Dependency inventory (root)

Source: `package.json` after remediation. Direct production deps: Express, React 19, Vite build chain (runtime ships `dist/`), Drizzle ORM, PG, Argon2, GenAI SDK (mocked in tests), WS, Tailwind/vite plugins.

| Package | Role | Changed in 06 |
| --- | --- | --- |
| `xlsx` | — | **Removed** (PR-01) |
| `drizzle-kit` | migrations CLI | Moved to **devDependencies** |
| `cross-spawn` | transitive | **override** 7.1.2 |
| `esbuild` | vite/tsx/drizzle-kit | pinned **0.25.12** + overrides |
| `eslint`, `@eslint/js`, `globals` | harness lint | **Added** (dev) |

Full tree (sanitized): `artifacts/npm-ls-summary.json` derived from `_npm_ls_all.json` (paths redacted in worker notes).

`npm ci` smoke: disposable temp dir **exit 0** (lockfile consistent).