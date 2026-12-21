# 12 — Modified, created, and deleted files

Inventory against `rollback-snapshots/pre-rifad-dynamic-cms-20261220.manifest.json` (snapshot 2026-12-20 Istanbul). Machine-readable copy: `evidence/changed-files.json`.

**Totals:** 35 modified · 44 created · 1 deleted · plus this audit tree under `docs/audit/remediation/rifad-dynamic-cms-owner-management/` (00–14 + `evidence/`).

`package-lock.json` may differ from the snapshot manifest entry but is not part of the SHA manifest list.

## Deleted (1)

| Path | Reason |
|---|---|
| `src/components/admin/AdminDesignStudioSection.tsx` | Replaced by CMS hub (`CmsAdminHub.tsx` and sub-editors) |

## Modified (35)

| Path | Area |
|---|---|
| `public/sw.js` | Never cache `/api/`; PWA shell |
| `server.ts` | Mount CMS routes + scheduler |
| `server/adminEnterprise/adminRoutePermissions.ts` | `cms:*` route map |
| `server/adminEnterprise/rbac.ts` | CMS permission constants |
| `server/db/schema.ts` | Drizzle CMS tables |
| `server/repositories/jsonRepository.ts` | JSON CMS store hooks |
| `server/repositories/postgresRepository.ts` | PG CMS store hooks |
| `server/seo/routes.ts` | Crawler HTML + manifest |
| `server/seo/sitemap.ts` | CMS noindex exclusions |
| `src/App.tsx` | `CmsProvider`, announcements, home sections |
| `src/components/BrandLogo.tsx` | CMS logo slots |
| `src/components/BreedsAndPricesView.tsx` | Inner banners / notices |
| `src/components/CommissionView.tsx` | CMS commission notice |
| `src/components/ContactSection.tsx` | CMS contact |
| `src/components/DynamicHeroBanner.tsx` | CMS hero / inner banner |
| `src/components/Footer.tsx` | CMS footer |
| `src/components/GestationCalculatorView.tsx` | Page notices |
| `src/components/Header.tsx` | CMS navigation |
| `src/components/HeroSearch.tsx` | CMS home carousel |
| `src/components/HomeCategoriesSection.tsx` | Section overrides |
| `src/components/HomeCelebimLowerSections.tsx` | Section overrides |
| `src/components/HomeSections.tsx` | CMS home sections |
| `src/components/HowItWorksView.tsx` | CMS + page-copy |
| `src/components/InnerPageBanner.tsx` | CMS inner banners |
| `src/components/KnowledgePolicyViews.tsx` | CMS legal pages |
| `src/components/MobileBottomNav.tsx` | CMS nav labels |
| `src/components/PricingView.tsx` | CMS offerings + page-copy |
| `src/components/SeoRouteHead.tsx` | CMS SEO |
| `src/components/ServicesView.tsx` | CMS + page-copy |
| `src/components/WeightsCalculatorView.tsx` | Page notices |
| `src/components/admin/marai/MaraiAdminShell.tsx` | Link to CMS hub |
| `src/lib/i18n.tsx` | CMS-safe overrides |
| `src/lib/seo-head.ts` | CMS meta resolution |
| `src/types/marketplace.ts` | Shared types touch-up |
| `vite.config.ts` | Isolated visual-regression cache dir |

## Created (44)

### Database

- `drizzle/0019_cms_dynamic_content.sql`

### Server CMS engine

- `server/cms/store.ts`
- `server/cms/pgStore.ts`
- `server/cms/service.ts`
- `server/cms/routes.ts`
- `server/cms/scheduler.ts`
- `server/cms/media.ts`
- `server/cms/seo.ts`

### Shared CMS library (`src/lib/cms/`)

- `types.ts`, `defaults.ts`, `validate.ts`, `runtime.ts`, `context.tsx`, `client.ts`
- `legacy.ts`, `diff.ts`, `links.ts`, `richtext.ts`, `color.ts`, `assets.ts`
- `preview-params.ts`, `seo.ts`, `translation-keys.ts`, `translation-overrides.ts`
- `page-copy.ts`

### Admin UI (`src/components/admin/cms/`)

- `CmsAdminHub.tsx`, `CmsAdminPages.tsx`, `CmsDocumentWorkspace.tsx`
- `CmsFormFields.tsx`, `CmsMediaLibrary.tsx`, `CmsPageCopyEditor.tsx`
- `adminCmsUi.tsx`, `cmsEditorSchemas.tsx`, `formPath.ts`

### Public CMS helpers

- `src/components/cms/CmsPublic.tsx`, `CmsSocial.tsx`
- `public/theme-init.js`

### Tests & automation

- `tests/helpers/cmsTestKit.ts`
- `tests/unit/cms-schema.test.ts`
- `tests/integration/cms-dynamic-content.test.ts`
- `tests/integration/cms-scheduling-persistence.test.ts`
- `tests/integration/cms-postgres.test.ts`
- `scripts/rifad-cms-acceptance.ts`
- `scripts/rifad-cms-visual-regression.ts`

## Documentation & evidence (this folder)

| Item | Description |
|---|---|
| `00_INDEX.md` … `14_OWNER_ACCEPTANCE_SCENARIOS.md` | Handover set |
| `evidence/baseline-npm-test.txt` | 293/293 pre-change |
| `evidence/test-results/` | Final npm test, lint, build |
| `evidence/acceptance/` | 20 scenarios + admin screenshots |
| `evidence/visual/` | Pixel/a11y/overflow/PWA JSON + PNGs |
| `rollback-snapshots/pre-rifad-dynamic-cms-20261220/` | Pre-change file tree (reference) |