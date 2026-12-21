# 20 — Newsletter stability tests

## Unit

`tests/unit/newsletter-admin-errors.test.ts`

- Ensures `formatNewsletterAdminError` never surfaces raw `Failed to fetch`.

## Integration

`tests/integration/newsletter-admin-stability.test.ts`

- Concurrent admin newsletter API bursts (isolated harness).
- Buyer denied.

## Playwright (UI)

`scripts/rifad-newsletter-admin-stability.ts`

```powershell
$env:NEWSLETTER_STABILITY_MS='300000'  # 5 minutes
npx tsx scripts/rifad-newsletter-admin-stability.ts
```

- API cookie login (demo admin).
- Visits `/admin/newsletter-campaigns`.
- Cycles all 6 tabs + scoped **Refresh** every ~6.5s.

**Run 2026-12-21 (Istanbul):** 300s observe, **45** iterations, **0** UI `Failed to fetch`, **0** `pageerror`. Benign Vite HMR websocket console noise on headless `:3002` (filtered; does not affect admin data).

## Full regression gate

```text
npm test
```

Baseline **335** + **4** new newsletter tests = **339** total pass (2026-12-21).