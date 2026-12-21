# Integration approach

1. Extract scoped enterprise CSS from design `index.css` → `src/mirbah-admin-enterprise.css` (fix block comment for production minify).
2. Import CSS in `src/main.tsx` (global file; rules scoped under `[data-mirbah-admin]`).
3. Port design `MaraiAdminShell` + section components + marai overview widgets.
4. **Patch shell** with original 006F/006G routes: `monitoring-risk`, `decision-intelligence` in `NAV_ITEMS` and render blocks.
5. Apply `mirbah-card` to monitoring/decision stat cards (API logic unchanged).
6. Verify: typecheck, lint, build, 183 tests, prod audit 0, Playwright 210 matrix on isolated JSON + mock AI.

Excluded: preview mocks, design lockfile, `--legacy-peer-deps`, wholesale `src/` replace.