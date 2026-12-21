# 13 — Rollback Guide

There are two independent levels of rollback.

## A. Content rollback (no code change — preferred)

Use the admin: **التصميم وإدارة المحتوى**.

| Situation | Action |
|---|---|
| A published change is wrong | Open the area → **الإصدارات** → choose the earlier version → **مقارنة** → **استعادة ونشر** |
| Remove all customizations of one area from the live site | **إلغاء النشر** (the area returns to the approved design; recorded as a new revision, reversible) |
| Return a draft to the approved design | **استعادة التصميم المعتمد** → review → **نشر** |
| Stop a scheduled change | **المسودات والنشر المجدول** → **إلغاء** |
| A replaced image was wrong | **مكتبة الوسائط** → select the image → **استبدال الملف** with the previous file (the last 5 replaced files are kept in the media history) |

## B. Code rollback (restore the pre-RIPP-31 application)

Snapshot taken before any change: `rollback-snapshots/pre-rifad-dynamic-cms-20261220/` with SHA-256 manifest `pre-rifad-dynamic-cms-20261220.manifest.json` and archive `pre-rifad-dynamic-cms-20261220.zip`. `public/theme-init.js` was added to the snapshot folder afterwards from the identical Tasmem4 integration source (SHA-256 `A40589E9…92A2`).

PowerShell, from `C:\Users\nrdan\Desktop\saudiproje-main`, with the app stopped:

```powershell
# 1) Restore every pre-change file (35 modified + 1 deleted are covered by the snapshot)
robocopy rollback-snapshots\pre-rifad-dynamic-cms-20261220 . /E /NFL /NDL
# robocopy overwrites every file whose size/timestamp differs; exit codes 0–7 mean success

# 2) Remove files created by RIPP-31 (see 12_MODIFIED_FILES.md, "Created")
Remove-Item -Recurse -Force src\lib\cms, src\components\cms, src\components\admin\cms, server\cms
Remove-Item -Force drizzle\0019_cms_dynamic_content.sql, tests\helpers\cmsTestKit.ts, `
  tests\integration\cms-dynamic-content.test.ts, tests\integration\cms-postgres.test.ts, `
  tests\integration\cms-scheduling-persistence.test.ts, tests\unit\cms-schema.test.ts, `
  scripts\rifad-cms-acceptance.ts, scripts\rifad-cms-visual-regression.ts

# 3) Verify
npm run lint
npm test          # expect the original 293 tests
```

Data:
* `data/cms-store.json` (JSON) or the `cms_*` tables (PostgreSQL) are ignored by the old code; keep them to be able to roll forward again. Do not drop tables unless you intend to delete CMS history (export first).
* The legacy `data/site-customization.json` was never written by the CMS, so the old design studio resumes from its previous state.
* Uploaded CMS media lives under the media storage prefix `cms/`; it is unused by the old code and can be kept.

## C. Roll forward

Re-apply the RIPP-31 files (the working tree at handover) and restart. Content resumes from the stored CMS documents/revisions.
