# RIFAD — Homepage promotional announcement banner (copy + presentation)

**Repo:** `saudiproje-main`  
**Scope:** `SiteAnnouncementBanner` in `src/App.tsx` + default copy in `src/lib/site-customization.ts` + server sanitization fields only.  
**Unchanged:** `ctaTarget` (`commission`), dismiss state, commission/eligibility logic elsewhere.

## Copy (defaults)

| | AR | EN |
|---|----|----|
| Headline | ابدأ تجارتك مع رِفاد بدون عمولة! | Start selling on RIFAD with zero commission! |
| Description | إعفاء من عمولة البيع لأول 30 يوماً، ثم لأول عمليتي بيع عبر المنصة. | Enjoy commission-free sales for your first 30 days, followed by your first two sales through the platform. |
| CTA | اكتشف العرض | Explore the offer |

Banner now renders for **both** locales (previously hidden in EN). Persisted site config without new fields falls back to defaults for headline/description/EN labels.

## Layout

- Dark brown + gold (`dark-gold` tone preserved)
- Desktop: ~60–70px row — icon, headline + description, CTA, close
- Mobile: stacked CTA full-width when narrow; RTL/LTR via `dir`
- `role="region"` + localized `aria-label`

## Tests

- `npm run lint:typecheck` — pass
- `npm test` — **275 / 275** pass

## Screenshots (`screenshots/` on owner preview :3002)

| File pattern | When |
|--------------|------|
| `before-{desktop,mobile}-{ar,en}-{1280,390}.png` | Pre-change capture |
| `after-{desktop,mobile}-{ar,en}-{1280,390}.png` | Post-change (banner region crop) |

Re-run: `APP_BASE_URL=http://127.0.0.1:3002 node scripts/rifad-homepage-promo-banner-evidence.mjs`  
Before replay: `BANNER_CAPTURE_PHASE=before` (if needed).

## Changed files

- `src/App.tsx`
- `src/lib/site-customization.ts`
- `server/siteCustomization.ts`
- `scripts/rifad-homepage-promo-banner-evidence.mjs`