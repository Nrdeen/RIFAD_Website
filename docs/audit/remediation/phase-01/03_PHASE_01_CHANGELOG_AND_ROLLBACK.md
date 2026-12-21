---
cursor:
  subagentId: "bc-6fe0fb94-b66f-51ae-a765-14ed59e5e12a"
---

# المرحلة 1 — سجل التغيير والرجوع

التاريخ: الخميس 17 ديسمبر 2026 (أوروبا/إسطنبول).  
لا يوجد commit ولا push ولا deploy.

## ملفات جديدة

- `C:\Users\nrdan\Desktop\saudiproje-main\server\httpGuard.ts`
- `C:\Users\nrdan\Desktop\saudiproje-main\server\auth\requestOrigin.ts`
- `C:\Users\nrdan\Desktop\saudiproje-main\server\startupError.ts`
- `C:\Users\nrdan\Desktop\saudiproje-main\scripts\start-production.ts`
- `C:\Users\nrdan\Desktop\saudiproje-main\tests\unit\phase1-guards.test.ts`
- `C:\Users\nrdan\Desktop\saudiproje-main\tests\integration\phase1-security.test.ts`

## ملفات عُدّلت

- `C:\Users\nrdan\Desktop\saudiproje-main\server.ts`
- `C:\Users\nrdan\Desktop\saudiproje-main\server\config.ts`
- `C:\Users\nrdan\Desktop\saudiproje-main\server\auth\routes.ts`
- `C:\Users\nrdan\Desktop\saudiproje-main\vite.config.ts`
- `C:\Users\nrdan\Desktop\saudiproje-main\package.json` (`start` فقط)

`npm run build` أعاد توليد `C:\Users\nrdan\Desktop\saudiproje-main\dist\`. هذا ناتج بناء وليس تعديل منطق الواجهة.

لم يُمس `finalproje` ولا `_marai_admin_design` ولا تقارير `docs\audit\01` حتى `04`.

## نسخة الرجوع

قبل أول تعديل نُسخت المصادر المتأثرة إلى مجلد خارج أي جذر يخدمه الويب:

`C:\Users\nrdan\Desktop\mirbah-phase1-rollback-20261217`

الملفات هناك: `server.ts`، `package.json`، `vite.config.ts`، `server\config.ts`، `server\auth\routes.ts`، و`MANIFEST.txt`.

## الرجوع

1. أوقف عملية مِرباح إن كانت تعمل، بعد التأكد أن سطر الأمر هو `server.ts` من هذا المجلد.
2. انسخ الملفات الخمسة من مجلد الرجوع فوق النسخ الحالية.
3. احذف الملفات الجديدة الستة أعلاه إذا كان الرجوع كاملًا.
4. شغّل `npm run build` إذا بقي `npm start` يشير إلى بناء `dist` القديم أو الجديد.
5. لا تستعد `data\store.json` من هذه العملية؛ الملف الحي لم يُستبدل.

الرجوع يعيد الاستماع على `0.0.0.0` وتقديم ملفات المشروع في وضع التطوير. هذا هو السلوك الذي أُغلقت ثغرته.
