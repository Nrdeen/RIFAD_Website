# PR-01 — `xlsx`

## Evidence

- `rg 'from [\"']xlsx'` on root `src/`, `server/`, `scripts/` → **no matches**.
- Usage only under nested copies: `finalproje/.../exportReports.ts`, `_marai_admin_design/...` (not built by root `npm run build`).

## Action

Removed `"xlsx": "^0.18.5"` from root `package.json` / lockfile.

## Risk

Admin export in nested folders still references `xlsx` if those trees are built separately — **out of root deploy path**; document for monorepo cleanup later.