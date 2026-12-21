# Phase 06A — Supply chain

| Step | Result |
| --- | --- |
| `npm ci` (full, disposable temp) | **0** (Phase 06) |
| `npm ci --omit=dev` (06A temp) | **0** |
| SBOM | `artifacts/sbom-prod.cdx.json` (`npm sbom --sbom-format cyclonedx --omit dev`) |
| Lifecycle scripts | argon2 `node-gyp-build`, esbuild `postinstall` — documented; no `npm audit fix --force` |

## npm ls snapshot

Full tree captured in Phase 06 `phase-06/_npm_ls_all.json`; 06A uses `npm explain` for esbuild/cross-spawn/drizzle-kit in doc `04`.