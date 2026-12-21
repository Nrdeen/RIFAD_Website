# 10 — Test, build, and integration verdict

## Commands (2026-12-20, Europe/Istanbul)

```text
npm test          → tests 285, pass 285, fail 0 (~60.6s)
npm run lint      → FAIL (eslint scripts only; typecheck leg PASS)
npm run build     → PASS (~4.5s)
npx tsc --noEmit  → PASS
```

## Integration verdict

**CONDITIONAL_PASS**

- Tasmem4-approved UI is merged locally into `saudiproje-main`.
- Production API client and server behavior preserved.
- Automated regression bar **met** (285/285).
- Remaining work is **owner visual QA** (screenshots vs Tasmem4), optional full axe/playwright matrix, and ESLint cleanup in `scripts/` (orthogonal to design merge).

## Files touched beyond Tasmem4 bulk copy

- `src/components/InnerPageBanner.tsx` — token-aligned warm/dark surfaces for banner + tests.
- `src/components/IntlPhoneField.tsx` — ISO code + sheet title contract.
- `tests/unit/site-search.test.ts` — assert unified `InnerPageBanner` instead of duplicated class strings.

## Preview

Restart owner server:

```powershell
cd C:\Users\nrdan\Desktop\saudiproje-main
$env:APP_PORT='3002'
npm run dev
```

Open **http://127.0.0.1:3002** (do not change `.env`).