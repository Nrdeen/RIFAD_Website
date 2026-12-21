# 02 — Preparation and diff inventory

## Rollback snapshot

- **Filesystem mirror:** `rollback-pre-integration/` under this folder (`src/`, `public/`, `index.html` from pre-merge state).
- **Desktop ZIP:** `RIFAD_INTEGRATION_ROLLBACK_20261220-1944.zip` attempted on Desktop; **failed** on file lock (`public/assets/aistudio/ads_361ee222.html`). Use the on-disk mirror for rollback.

### Rollback procedure

1. Stop owner dev server on port 3002.
2. Copy `rollback-pre-integration/src` → `saudiproje-main/src`, `rollback-pre-integration/public` → `public`, `rollback-pre-integration/index.html` → root.
3. Re-run `npm test` and `npm run build`.
4. Restart with `APP_PORT=3002 npm run dev`.

## Tasmem4 vs prod (pre-merge)

- ~**95** differing `src` TS/TSX/CSS files (excluding intentional `lib/api.ts` retention).
- Tasmem4-only components copied: `InnerPageBanner.tsx`, `BreedersHeroBanner.tsx`.
- `lib/api.ts`: prod retained (~49k chars); Tasmem4 design copy **not** imported.

## Post-merge manifest

- **388** paths added or changed vs rollback — see [MODIFIED_FILES.txt](MODIFIED_FILES.txt) (`M` = modified, `A` = added).

## Dependency / route diff

- No `package.json` dependency changes in this integration pass.
- No new `preview/` folder in production tree.
- `grep` on `src/` for `rifadMock`, `preview/` → **no matches**.