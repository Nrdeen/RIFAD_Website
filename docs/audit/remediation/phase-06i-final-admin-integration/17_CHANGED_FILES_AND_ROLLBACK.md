# Changed files and rollback (006I)

## New

- `src/mirbah-admin-enterprise.css` — scoped enterprise tokens (`[data-mirbah-admin]`)
- `src/components/admin/marai/AdminOverviewAnalytics.tsx`
- `src/components/admin/marai/AdminDailyPriorities.tsx`
- `src/components/admin/marai/AdminNotificationBell.tsx`
- `scripts/run-phase06i-playwright-matrix.mjs`

## Modified

- `src/main.tsx` — import enterprise admin CSS
- `src/components/admin/marai/MaraiAdminShell.tsx` — design shell + **15** nav items (incl. monitoring/decision)
- `src/components/admin/AdminShared.tsx`
- `src/components/admin/AdminListingsSection.tsx`
- `src/components/admin/AdminCatalogSection.tsx`
- `src/components/admin/AdminCommissionsSection.tsx`
- `src/components/admin/AdminContentSection.tsx`
- `src/components/admin/AdminDesignStudioSection.tsx`
- `src/components/admin/AdminInquiriesSection.tsx`
- `src/components/admin/AdminAuditSection.tsx`
- `src/components/admin/AdminAiCommandCenterSection.tsx`
- `src/components/admin/AdminIntelligentReportsSection.tsx`
- `src/components/admin/AdminLoginPortal.tsx`
- `src/components/admin/AdminMonitoringSection.tsx` — `mirbah-card` styling only
- `src/components/admin/AdminDecisionIntelligenceSection.tsx` — `mirbah-card` styling only

## Not touched (preserved)

- `src/lib/api.ts`, server AI (006H-A1/A2), auth/RBAC, 006D–G backend routes, marketplace customer UI CSS root.

## Rollback

1. Restore the files above from a **pre-006I backup** of `saudiproje-main` (or re-copy PRE-era originals for `MaraiAdminShell` and section TSX).
2. Remove `src/mirbah-admin-enterprise.css` and its import from `src/main.tsx`.
3. Re-run `npm run typecheck`, `npm test`, `npm run build`.

No git snapshot was available on Desktop; owner should keep a zip/branch before deploying integrated UI.