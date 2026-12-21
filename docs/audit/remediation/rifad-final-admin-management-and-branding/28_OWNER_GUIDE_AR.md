# 28 — دليل المالك (عربي)

## المعاينة المحلية

افتح **http://127.0.0.1:3002** — يجب أن يستجيب `/api/v1/live` بـ `ok: true`.

## لوحة الإدارة

1. **الدخول:** بوابة الإدارة بحساب `admin` (مثال التطوير: مشرف تجريبي أو `khaled.admin` بعد تعيين RBAC).
2. **إدارة المشرفين والصلاحيات:** القائمة ← **النظام والهوية** ← **إدارة المشرفين والصلاحيات** (`/admin/admin-access`).
   - إضافة مشرف: اختر مستخدمًا بدور admin في المنصة، عيّن `staffRole`، فعّل «يجب تغيير كلمة المرور» للدعوة.
   - المالك المحمي: صفوف `ownerProtected` لا تُخفَّض من الواجهة دون سياسة الخادم.
3. **التصميم وإدارة المحتوى (CMS):** `/admin/design` — يتطلب أدوارًا مثل `super_admin` أو `content_catalog` مع صلاحيات `cms:*`.
4. **النشرة البريدية:** `/admin/newsletter-campaigns` — بيانات API؛ التسليم **محاكاة** في التطوير.

## صلاحيات المالك (khaled.admin)

تم التحقق سابقًا: `super_admin` في `admin-enterprise-security.json` (`usr_4ddd425b`) — راجع `rifad-dynamic-cms-owner-management/evidence/test-results/owner-cms-bootstrap-verify.json`. **لا تُعدَّل** ملفات الأمان يدويًا؛ استخدم تبويب المشرفين أو إجراءات المالك المدعومة.

## لقطات

راجع `evidence/visual/` ومجلد قبول CMS تحت `rifad-dynamic-cms-owner-management/evidence/acceptance/screenshots/`.