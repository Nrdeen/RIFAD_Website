# 05 — Rollback

1. Restore code from `rollback-snapshots/pre-official-adoption/`:
   - `brand.ts`, `BrandLogo.tsx`, `Header.tsx`, `Footer.tsx`
2. Restore brand binaries from `rollback-snapshots/pre-official-adoption/brand-assets/`
3. Revert `src/index.css` header trial selectors if needed (git diff on `.souq-header` block)
4. Restart dev server on **:3002** and re-run `npm test`

Trial assets remain under `public/assets/brand/trial/` for emergency re-enable (legacy flag removed in adoption branch).