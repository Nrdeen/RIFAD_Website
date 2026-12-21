# Phase 03 — تحقق المتصفح

| معرّف | الطريقة | النتيجة |
| --- | --- | --- |
| `phase03_auth_harness` | `tests/integration/phase3-auth-harness.test.ts` على خادم معزول | **PASS** |
| `register_201` | تسجيل جديد يصدر جلسة | **PASS** |
| `register_dup_202` | تكرار بدون `sid` | **PASS** |
| `change_password_flow` | تغيير كلمة المرور بعد الدخول | **PASS** |
| `playwright_password_hint` | `scripts/playwright-phase03-auth.mjs` | **BLOCKED** — منفذ 3002 مشغول أثناء التشغيل؛ أعد المحاولة بعد إيقاف `npm run dev` وتشغيل `node scripts/run-phase03-verification.mjs` |
| mobile UI | لقطات 02B منقولة كمرجع | **NOT RE-RUN** (لا redesign) |