# دليل إعداد PostgreSQL محلياً (اختياري)

1. من جذر المشروع: `npm run db:up` — يكتب `.env` (لا تلصق كلمات المرور في الدردشة).
2. تحقق: `npx tsx scripts/postgres-discovery.ts` — يجب أن يظهر `ok: true` و`hasListingsTable`.
3. طبّق الترحيلات: `npx tsx scripts/run-drizzle-migrate.ts --apply`
4. شغّل التطوير: `STORAGE_BACKEND=postgres` في `.env` ثم `npm run dev` على loopback فقط.
5. اختبارات PG: `npm test` — يجب أن يمرّ `phase3-postgres.test.ts` بدلاً من SKIP.

للتراجع: أوقف العنقود، احذف `data/postgres` فقط إن كانت بيئة تجريبية — **لا تحذف** `data/store.json` الحي.