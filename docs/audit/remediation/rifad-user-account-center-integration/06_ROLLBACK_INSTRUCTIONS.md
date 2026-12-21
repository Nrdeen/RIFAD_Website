# Rollback Instructions

1. Stop the dev server if running on port **3002**.
2. Extract `C:\Users\nrdan\Desktop\RIFAD_ACCOUNT_CENTER_ROLLBACK_20261219.zip` over:
   - `src/components/DashboardView.tsx`
   - `src/App.tsx`
   - `src/lib/router.ts`
3. Remove or ignore `src/components/AccountCenterView.tsx` and `src/components/accountCenter/` if returning fully to legacy UI.
4. Run `npm test` (expect ≥261 pass) and `npm run build`.
5. No git push/deploy required for local rollback (owner policy: local-only).