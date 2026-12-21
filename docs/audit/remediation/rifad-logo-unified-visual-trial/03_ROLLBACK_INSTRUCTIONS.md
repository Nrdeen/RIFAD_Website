# Rollback Instructions

1. Confirm cwd: `Set-Location C:\Users\nrdan\Desktop\saudiproje-main`
2. Set `HEADER_LOGO_TRIAL_ACTIVE = false` in `src/lib/brand.ts` (restores official header logo + Arabic title lockup).
3. Optional file restore from `rollback-snapshots/pre-unified-trial/`:
   - `Header.tsx`, `brand.ts`, `BrandLogo.tsx`, `index.css`
4. Do **not** delete `public/assets/brand/rifad-official-logo-*` or unified trial files unless reclaiming disk after owner decision.

No git operations required per owner policy.