# 10 — Remaining Limitations & Owner Actions

## A. Owner authorization required (not executed by design)

### A1. Give the owner account CMS editing/publishing rights
**Status (2026-12-21, local `:3002` JSON):** **Done.** `data/admin-enterprise-security.json` now assigns `usr_4ddd425b` (`khaled.admin`) as `super_admin` with `ownerProtected: true`. Pre-bootstrap note: `data/backups/admin-enterprise-pre-owner-bootstrap-20261221.json`. Audit row: `staff.bootstrap` in the same file. Other admins remain without a staff row → `read_only_analyst` until assigned via enterprise staff management.

Previously the live JSON data had **no** `data/admin-enterprise-security.json`, so every admin resolved to `read_only_analyst` (view-only CMS). Staff roles are normally assigned from the staff-management API, which requires an existing `super_admin` — so the first owner role must be bootstrapped once.

When bootstrap is needed on another environment (JSON backend):
1. Stop the app and back up the `data/` folder.
2. Create `data/admin-enterprise-security.json` with the owner's admin user id (from `data/store.json`, user with `role: "admin"` belonging to the owner):
   ```json
   {
     "staff": [
       {
         "userId": "<owner-admin-user-id>",
         "staffRole": "super_admin",
         "status": "active",
         "ownerProtected": true,
         "mustChangePassword": false,
         "mfaEnabled": false,
         "updatedAt": "<current ISO time>"
       }
     ],
     "mfaSecrets": [],
     "recoveryCodes": [],
     "audit": []
   }
   ```
3. Start the app. The owner now has full CMS rights (incl. legal content) and can assign `general_admin` / `content_catalog` roles to others from the admin.
4. Reversal: delete the file (returns to the current state).

On PostgreSQL deployments the same row goes into the enterprise staff table created by the RIFAD-013B migration.

Until then the CMS is fully functional for any account holding `super_admin` / `general_admin` — verified end-to-end with synthetic administrators in isolated instances.

### A2. Confirm public contact details
The site currently shows the legacy defaults `920000000`, `966500000001`, `support@mirbah.sa` (unchanged from before). Update them in **معلومات التواصل** and publish.

### A3. PostgreSQL production
Apply `drizzle/0019_cms_dynamic_content.sql` to the production database (backup first). Until applied, a PostgreSQL deployment keeps serving the approved defaults/legacy content read-only and the admin shows "جداول نظام المحتوى غير مهيأة". The live PostgreSQL service was not touched.

## B. Known limitations

1. **Media index size in the admin:** image previews in editors use the 200 most recent library items; older referenced images still render on the site and in the library page (paged), but an editor thumbnail may show "غير متوفرة" for very old items until the library is browsed.
2. **Responsive WebP variants** are generated in the admin's browser (no paid image service). Browsers without `createImageBitmap`/WebP canvas support upload the original only (still valid).
3. **Translation editor scope:** only allow-listed public strings are editable; strings embedded in functional components (calculators, forms, dashboards) stay code-owned by design (see `03`).
4. **How-it-works page chrome** (breadcrumb and role tabs) remains Arabic-only as before; all content blocks on the page are editable and bilingual.
5. **Legacy API client methods** `updateSiteCustomization`/`resetSiteCustomization` remain in `src/lib/api.ts` unused: the file is SHA-256-pinned by an existing contract test (`rifad-final-design-integration-closure`), so it was restored byte-for-byte rather than edited. The server endpoints return `410 moved_to_cms`.
6. **Scheduling granularity:** the worker checks every 15 s by default (configurable 0.2–300 s); publication happens within that interval after the chosen minute.
7. **Preview of unsaved edits:** preview shows saved drafts; the editor saves before previewing when there are unsaved changes ("حفظ ومعاينة").
8. **Free-form layout:** layouts and component structure stay within the approved Tasmem4 design (presets, toggles, order) — intentional (§29 "no redesign").

## C. Not verifiable in this environment

* Real production PostgreSQL behaviour (verified on the isolated PostgreSQL 17 harness instead).
* Production build served behind the real domain/CDN (local production build verified; production deployment not performed per restrictions).
