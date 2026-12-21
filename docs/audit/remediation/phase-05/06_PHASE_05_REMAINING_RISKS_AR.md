# المرحلة 05 — مخاطر متبقية

| المعرف | الوصف | الشدة |
| --- | --- | --- |
| GEMINI-LIVE | لم يُختبر مزود Gemini الحي أو ميزانية Google Cloud في هذه المرحلة | متوسط |
| QUOTA-RACE | حجز الحصة اليومية يستخدم نفس نموذج upsert مثل SEC-RATE-01 وليس SQL شرطيًا واحدًا | منخفض |
| GUEST-DEV | التطوير ما زال يسمح للضيف ما لم يُضبط `AI_ALLOW_GUEST=false` | مقبول |
| PG-HARNESS | اختبار حصة PG يتخطى بدون قاعدة محلية | تشغيلي |
| AUTH-E2E | Playwright لم يثبت تدفق تسجيل دخول كامل للمساعد | منخفض (API مغطى) |

إنتاج OCI: يتطلب `STORAGE_BACKEND=postgres`, `RATE_LIMIT_BACKEND=postgres`, `AI_ALLOW_GUEST=false`, ومفتاح Gemini على الخادم فقط.