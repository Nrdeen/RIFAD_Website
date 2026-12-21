# 14 — Owner Acceptance Scenarios (§25)

Run: 2026-12-20T22:35:53.143Z · Environment: isolated synthetic JSON instance (temporary DATA_DIR, never the live data).
Script: `scripts/rifad-cms-acceptance.ts` (Playwright Chromium + API) — synthetic super admin, content editor and read-only analyst; synthetic buyer/seller.

**Result: 20/20 scenarios passed.**

| # | السيناريو | Scenario | Result | Checks |
|---|---|---|---|---|
| S1 | تعديل نص الشريط الترويجي، حفظه كمسودة، التأكد من عدم ظهوره للزوار، ثم نشره وظهوره | Promotional bar: draft stays private, publish makes it public (admin UI) | ✅ PASS | 5 |
| S2 | رفع صورة بانر جديدة للرئيسية وتعديل النص العربي والإنجليزي ومعاينته ونشره والتحقق على سطح المكتب والجوال | Homepage banner: upload images, edit AR/EN, preview, publish, verify desktop & mobile | ✅ PASS | 7 |
| S3 | جدولة بانر وإعادة تشغيل التطبيق والتحقق من النشر في موعده مرة واحدة | Scheduled banner publishes correctly after an application restart | ✅ PASS | 8 |
| S4 | تغيير الخلفية المشتركة للبانرات الداخلية وتحديث الصفحات الوارثة مع بقاء البانرات المخصصة | Shared inner banner background updates inheriting pages; dedicated banners unchanged | ✅ PASS | 4 |
| S5 | تخصيص بانر صفحة واحدة دون تغيير بقية الصفحات | Page-specific banner text override leaves other pages unchanged | ✅ PASS | 2 |
| S6 | تغيير صورة الجوال فقط دون التأثير على صورة سطح المكتب | Changing only the mobile banner image leaves the desktop image unaffected | ✅ PASS | 3 |
| S7 | تغيير شعار الوضع الداكن دون التأثير على الوضع الفاتح | Changing the dark-mode logo leaves light-mode branding unaffected | ✅ PASS | 2 |
| S8 | إعادة ترتيب أقسام الرئيسية وظهور الترتيب في الموقع | Reordering homepage sections updates the public page | ✅ PASS | 1 |
| S9 | تعديل معلومات التواصل وظهورها في التذييل وصفحة التواصل | Updated contact information is used by the footer and contact components | ✅ PASS | 6 |
| S10 | تعديل المحتوى العربي والإنجليزي باستقلالية | Arabic and English informational content are edited independently | ✅ PASS | 4 |
| S11 | تحديث بيانات تحسين محركات البحث والتحقق من المخرجات الفعلية | SEO metadata changes reach the actual page output | ✅ PASS | 5 |
| S12 | استعادة إصدار سابق وعودة الموقع لحالته السابقة | Restoring an earlier published revision returns the public site to that state | ✅ PASS | 3 |
| S13 | إعادة التشغيل والتحقق من بقاء الإعدادات المنشورة | Published settings persist across an application restart | ✅ PASS | 2 |
| S14 | عدم الكتابة فوق تخصيصات المالك عند التشغيل أو الترحيل | Startup does not overwrite existing owner-customized settings | ✅ PASS | 3 |
| S15 | رفض الوصول غير المصرح به من الخادم | Unauthorized CMS access is rejected by the backend | ✅ PASS | 10 |
| S16 | رفض أو تنقية HTML الضار والروابط غير الآمنة والملفات غير الصالحة | Malicious HTML, unsafe URLs and invalid uploads are rejected or sanitized | ✅ PASS | 6 |
| S17 | منع المستخدمين العاديين من المسودات وسجلات التدقيق والبيانات الخاصة | Ordinary users cannot access drafts, audit logs or private CMS data | ✅ PASS | 8 |
| S18 | عدم تأثير النشر على حسابات العمولة والدفع والاستحقاقات | Published CMS changes never alter commission, payment or entitlement calculations | ✅ PASS | 3 |
| S19 | منع الحذف النهائي للوسائط المستخدمة في محتوى منشور | Media referenced by published content cannot be destructively deleted | ✅ PASS | 2 |
| S20 | بقاء مظهر الموقع المعتمد كما هو مباشرة بعد التكامل | Approved default appearance is unchanged immediately after CMS integration | ✅ PASS | 5 |

## Details

### S1 — Promotional bar: draft stays private, publish makes it public (admin UI)

تعديل نص الشريط الترويجي، حفظه كمسودة، التأكد من عدم ظهوره للزوار، ثم نشره وظهوره

Status: **PASS** · Duration: 15.6 s

Checks:
- draft saved from the admin editor
- public API does not expose the draft
- public home does not show the draft
- admin preview shows the draft
- public home shows the published text

Evidence:
- [`evidence/acceptance/screenshots/S01-admin-draft-saved.png`](evidence/acceptance/screenshots/S01-admin-draft-saved.png)
- [`evidence/acceptance/screenshots/S01-public-before-publish.png`](evidence/acceptance/screenshots/S01-public-before-publish.png)
- [`evidence/acceptance/screenshots/S01-admin-preview.png`](evidence/acceptance/screenshots/S01-admin-preview.png)
- [`evidence/acceptance/screenshots/S01-admin-published.png`](evidence/acceptance/screenshots/S01-admin-published.png)
- [`evidence/acceptance/screenshots/S01-public-after-publish.png`](evidence/acceptance/screenshots/S01-public-after-publish.png)

### S2 — Homepage banner: upload images, edit AR/EN, preview, publish, verify desktop & mobile

رفع صورة بانر جديدة للرئيسية وتعديل النص العربي والإنجليزي ومعاينته ونشره والتحقق على سطح المكتب والجوال

Status: **PASS** · Duration: 29.3 s

Checks:
- desktop and mobile images uploaded through the media picker (WebP variants generated in-browser)
- both uploads are in the media library
- responsive variants were stored for uploaded images
- desktop hero renders the uploaded desktop image
- Arabic banner title is public
- English banner title is public
- mobile hero renders the uploaded mobile image

Evidence:
- [`evidence/acceptance/screenshots/S02-admin-preview-desktop.png`](evidence/acceptance/screenshots/S02-admin-preview-desktop.png)
- [`evidence/acceptance/screenshots/S02-admin-preview-mobile.png`](evidence/acceptance/screenshots/S02-admin-preview-mobile.png)
- [`evidence/acceptance/screenshots/S02-admin-published.png`](evidence/acceptance/screenshots/S02-admin-published.png)
- [`evidence/acceptance/screenshots/S02-public-desktop.png`](evidence/acceptance/screenshots/S02-public-desktop.png)
- [`evidence/acceptance/screenshots/S02-public-desktop-en.png`](evidence/acceptance/screenshots/S02-public-desktop-en.png)
- [`evidence/acceptance/screenshots/S02-public-mobile.png`](evidence/acceptance/screenshots/S02-public-mobile.png)

### S3 — Scheduled banner publishes correctly after an application restart

جدولة بانر وإعادة تشغيل التطبيق والتحقق من النشر في موعده مرة واحدة

Status: **PASS** · Duration: 29.9 s

Checks:
- draft saved
- publication scheduled
- application stopped before the scheduled time
- application restarted after the scheduled time
- scheduled content is public after restart
- schedule marked published
- exactly one scheduled publication revision
- scheduled eyebrow visible on the public home page

Evidence:
- [`evidence/acceptance/screenshots/S03-admin-scheduled.png`](evidence/acceptance/screenshots/S03-admin-scheduled.png)
- [`evidence/acceptance/screenshots/S03-public-after-restart.png`](evidence/acceptance/screenshots/S03-public-after-restart.png)

### S4 — Shared inner banner background updates inheriting pages; dedicated banners unchanged

تغيير الخلفية المشتركة للبانرات الداخلية وتحديث الصفحات الوارثة مع بقاء البانرات المخصصة

Status: **PASS** · Duration: 9.0 s

Checks:
- /pricing inherits the new shared background
- /about inherits the new shared background
- /help inherits the new shared background
- contact keeps its dedicated banner image

Evidence:
- [`evidence/acceptance/screenshots/S04-help-shared-banner.png`](evidence/acceptance/screenshots/S04-help-shared-banner.png)
- [`evidence/acceptance/screenshots/S04-contact-dedicated-banner.png`](evidence/acceptance/screenshots/S04-contact-dedicated-banner.png)

### S5 — Page-specific banner text override leaves other pages unchanged

تخصيص بانر صفحة واحدة دون تغيير بقية الصفحات

Status: **PASS** · Duration: 5.8 s

Checks:
- breeds banner shows the override
- pricing banner title unchanged

Evidence:
- [`evidence/acceptance/screenshots/S05-breeds-override.png`](evidence/acceptance/screenshots/S05-breeds-override.png)

### S6 — Changing only the mobile banner image leaves the desktop image unaffected

تغيير صورة الجوال فقط دون التأثير على صورة سطح المكتب

Status: **PASS** · Duration: 17.2 s

Checks:
- desktop image reference unchanged
- desktop slide 2 still renders its original image
- mobile slide 2 renders the new mobile image

Evidence:
- [`evidence/acceptance/screenshots/S06-desktop-slide2.png`](evidence/acceptance/screenshots/S06-desktop-slide2.png)
- [`evidence/acceptance/screenshots/S06-mobile-slide2.png`](evidence/acceptance/screenshots/S06-mobile-slide2.png)

### S7 — Changing the dark-mode logo leaves light-mode branding unaffected

تغيير شعار الوضع الداكن دون التأثير على الوضع الفاتح

Status: **PASS** · Duration: 8.0 s

Checks:
- light mode shows the official logo
- dark mode shows the new dark logo

Evidence:
- [`evidence/acceptance/screenshots/S07-light-logo.png`](evidence/acceptance/screenshots/S07-light-logo.png)
- [`evidence/acceptance/screenshots/S07-dark-logo.png`](evidence/acceptance/screenshots/S07-dark-logo.png)

### S8 — Reordering homepage sections updates the public page

إعادة ترتيب أقسام الرئيسية وظهور الترتيب في الموقع

Status: **PASS** · Duration: 5.3 s

Checks:
- FAQ now renders before the categories section

Evidence:
- [`evidence/acceptance/screenshots/S08-home-reordered.png`](evidence/acceptance/screenshots/S08-home-reordered.png)

### S9 — Updated contact information is used by the footer and contact components

تعديل معلومات التواصل وظهورها في التذييل وصفحة التواصل

Status: **PASS** · Duration: 8.4 s

Checks:
- footer phone link updated
- footer email link updated
- footer WhatsApp link updated
- contact page shows the new phone
- contact page shows the new email
- {{phone}} placeholder in About FAQ resolves to the new phone

Evidence:
- [`evidence/acceptance/screenshots/S09-footer-contact.png`](evidence/acceptance/screenshots/S09-footer-contact.png)
- [`evidence/acceptance/screenshots/S09-contact-page.png`](evidence/acceptance/screenshots/S09-contact-page.png)

### S10 — Arabic and English informational content are edited independently

تعديل المحتوى العربي والإنجليزي باستقلالية

Status: **PASS** · Duration: 10.9 s

Checks:
- Arabic page shows the Arabic edit
- English page keeps its English copy
- Arabic unaffected by the English edit
- English shows the English edit

Evidence:
- [`evidence/acceptance/screenshots/S10-help-ar.png`](evidence/acceptance/screenshots/S10-help-ar.png)
- [`evidence/acceptance/screenshots/S10-help-en.png`](evidence/acceptance/screenshots/S10-help-en.png)

### S11 — SEO metadata changes reach the actual page output

تحديث بيانات تحسين محركات البحث والتحقق من المخرجات الفعلية

Status: **PASS** · Duration: 5.3 s

Checks:
- browser document title updated
- meta description updated
- noindex applied in the browser
- crawler HTML carries the new title
- noindex page removed from the sitemap

### S12 — Restoring an earlier published revision returns the public site to that state

استعادة إصدار سابق وعودة الموقع لحالته السابقة

Status: **PASS** · Duration: 12.9 s

Checks:
- newer revision is public
- public site returned to revision v1 text
- newer text no longer public

Evidence:
- [`evidence/acceptance/screenshots/S12-admin-compare.png`](evidence/acceptance/screenshots/S12-admin-compare.png)
- [`evidence/acceptance/screenshots/S12-public-restored.png`](evidence/acceptance/screenshots/S12-public-restored.png)

### S13 — Published settings persist across an application restart

إعادة التشغيل والتحقق من بقاء الإعدادات المنشورة

Status: **PASS** · Duration: 17.9 s

Checks:
- public CMS documents identical after restart
- published announcement still public after restart

Evidence:
- [`evidence/acceptance/screenshots/S13-home-after-restart.png`](evidence/acceptance/screenshots/S13-home-after-restart.png)

### S14 — Startup does not overwrite existing owner-customized settings

عدم الكتابة فوق تخصيصات المالك عند التشغيل أو الترحيل

Status: **PASS** · Duration: 0.0 s

Checks:
- CMS store file byte-identical after restart (no startup writes)
- no legacy customization file was created
- owner contact customization retained

### S15 — Unauthorized CMS access is rejected by the backend

رفض الوصول غير المصرح به من الخادم

Status: **PASS** · Duration: 3.9 s

Checks:
- guest rejected (401)
- buyer rejected
- read-only analyst can view
- read-only analyst cannot save
- content editor can save drafts
- content editor cannot publish
- branding needs its dedicated permission
- mutation without CSRF token rejected
- cross-origin mutation rejected
- buyer browser cannot open the CMS hub

Evidence:
- [`evidence/acceptance/screenshots/S15-buyer-admin-blocked.png`](evidence/acceptance/screenshots/S15-buyer-admin-blocked.png)

### S16 — Malicious HTML, unsafe URLs and invalid uploads are rejected or sanitized

رفض أو تنقية HTML الضار والروابط غير الآمنة والملفات غير الصالحة

Status: **PASS** · Duration: 7.3 s

Checks:
- HTML stripped from saved draft
- javascript: URL rejected
- SVG upload rejected (415)
- spoofed PNG rejected (415)
- decompression-bomb dimensions rejected (422)
- admin editor shows an inline error for unsafe URLs before saving

Evidence:
- [`evidence/acceptance/screenshots/S16-admin-inline-url-error.png`](evidence/acceptance/screenshots/S16-admin-inline-url-error.png)

### S17 — Ordinary users cannot access drafts, audit logs or private CMS data

منع المستخدمين العاديين من المسودات وسجلات التدقيق والبيانات الخاصة

Status: **PASS** · Duration: 3.9 s

Checks:
- private draft saved
- buyer blocked from /api/v1/admin/cms/documents/pages
- buyer blocked from /api/v1/admin/cms/audit
- buyer blocked from /api/v1/admin/cms/preview
- buyer blocked from /api/v1/admin/cms/revisions
- buyer blocked from /api/v1/admin/cms/media
- public config never contains drafts
- preview flag does not reveal drafts to non-admins

### S18 — Published CMS changes never alter commission, payment or entitlement calculations

عدم تأثير النشر على حسابات العمولة والدفع والاستحقاقات

Status: **PASS** · Duration: 3.8 s

Checks:
- commission settings API unchanged
- bootstrap commission settings unchanged
- commission notice shows the authoritative rate (1%) via placeholder

Evidence:
- [`evidence/acceptance/screenshots/S18-commission-notice.png`](evidence/acceptance/screenshots/S18-commission-notice.png)

### S19 — Media referenced by published content cannot be destructively deleted

منع الحذف النهائي للوسائط المستخدمة في محتوى منشور

Status: **PASS** · Duration: 5.1 s

Checks:
- deleting referenced media rejected (409)
- media still served for published content

Evidence:
- [`evidence/acceptance/screenshots/S19-admin-delete-blocked.png`](evidence/acceptance/screenshots/S19-admin-delete-blocked.png)

### S20 — Approved default appearance is unchanged immediately after CMS integration

بقاء مظهر الموقع المعتمد كما هو مباشرة بعد التكامل

Status: **PASS** · Duration: 20.4 s

Checks:
- public CMS config equals the approved default documents
- home hero renders
- header navigation labels and order unchanged
- inner banner keeps the approved light artwork
- mobile bottom navigation renders

Evidence:
- [`evidence/acceptance/screenshots/S20-home-default-desktop.png`](evidence/acceptance/screenshots/S20-home-default-desktop.png)
- [`evidence/acceptance/screenshots/S20-pricing-default-desktop.png`](evidence/acceptance/screenshots/S20-pricing-default-desktop.png)
- [`evidence/acceptance/screenshots/S20-home-default-mobile.png`](evidence/acceptance/screenshots/S20-home-default-mobile.png)

## Every CMS management page

Screenshots captured in the same run (synthetic admin, Arabic, desktop) — `evidence/acceptance/screenshots/admin-*.png`:

- [`admin-00-overview.png`](evidence/acceptance/screenshots/admin-00-overview.png)
- [`admin-01-announcements.png`](evidence/acceptance/screenshots/admin-01-announcements.png)
- [`admin-02-home-banners.png`](evidence/acceptance/screenshots/admin-02-home-banners.png)
- [`admin-03-inner-banners.png`](evidence/acceptance/screenshots/admin-03-inner-banners.png)
- [`admin-04-home-sections.png`](evidence/acceptance/screenshots/admin-04-home-sections.png)
- [`admin-05-navigation.png`](evidence/acceptance/screenshots/admin-05-navigation.png)
- [`admin-06-branding.png`](evidence/acceptance/screenshots/admin-06-branding.png)
- [`admin-07-logos-icons.png`](evidence/acceptance/screenshots/admin-07-logos-icons.png)
- [`admin-08-pages-content.png`](evidence/acceptance/screenshots/admin-08-pages-content.png)
- [`admin-09-media-library.png`](evidence/acceptance/screenshots/admin-09-media-library.png)
- [`admin-10-categories-breeds.png`](evidence/acceptance/screenshots/admin-10-categories-breeds.png)
- [`admin-11-plans-services.png`](evidence/acceptance/screenshots/admin-11-plans-services.png)
- [`admin-12-footer.png`](evidence/acceptance/screenshots/admin-12-footer.png)
- [`admin-13-contact.png`](evidence/acceptance/screenshots/admin-13-contact.png)
- [`admin-14-translations.png`](evidence/acceptance/screenshots/admin-14-translations.png)
- [`admin-15-seo.png`](evidence/acceptance/screenshots/admin-15-seo.png)
- [`admin-16-mobile-tablet.png`](evidence/acceptance/screenshots/admin-16-mobile-tablet.png)
- [`admin-17-drafts-schedules.png`](evidence/acceptance/screenshots/admin-17-drafts-schedules.png)
- [`admin-18-revisions-history.png`](evidence/acceptance/screenshots/admin-18-revisions-history.png)
- [`admin-en-overview.png`](evidence/acceptance/screenshots/admin-en-overview.png)
- [`admin-mobile-overview.png`](evidence/acceptance/screenshots/admin-mobile-overview.png)
