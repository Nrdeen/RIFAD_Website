# Dev-only audit status (honest)

`npm audit` (full tree) reports **4 moderate** after 006D-B:

- `esbuild <=0.24.2` under `drizzle-kit` → `@esbuild-kit/esm-loader` ( **devDependency** ).
- Existing root overrides pin `esbuild@0.25.12` for app tooling; nested copy remains inside drizzle-kit subtree.

**Production install (`npm ci --omit=dev`):** `found 0 vulnerabilities` — see `raw-logs/10_NPM_AUDIT_ISOLATED_PROD.txt`.

No audit suppression files added. Fixing dev esbuild is a separate drizzle-kit upgrade ticket (breaking change per npm).