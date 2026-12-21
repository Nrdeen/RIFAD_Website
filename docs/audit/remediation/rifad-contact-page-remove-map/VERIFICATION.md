# RIFAD — Remove map from Contact page (`/contact`)

**Scope:** `src/components/ContactSection.tsx` only.

## Removed

- Google Maps **iframe** embed block (container, caption bar, borders)
- `SAUDI_MAP_EMBED` / `SAUDI_MAP_LINK` constants
- **عرض الخريطة / Open map** link (avoids Google Maps navigation from this page)

## Preserved

- Contact header, direct channels, WhatsApp, quick channel buttons, support callout
- Inquiry form, categories, regions, validation
- `HomeQuickContactSection` when visibility flag enabled
- `MapPin` icon on coverage text row (location copy only, not a map widget)
- Maps on other pages (e.g. listing detail) untouched

## Verification

| Check | Result |
|-------|--------|
| `npm run lint:typecheck` | PASS |
| `npm test` | **275 / 275** |
| Map iframes on `/contact` | **0** (`screenshots/network-check.json`) |
| Google Maps network on load | **none** captured |

Screenshots: `screenshots/contact-no-map-{ar,en}-vw{390,768,1280}.png` on port **3002**.

Re-run: `APP_BASE_URL=http://127.0.0.1:3002 node scripts/rifad-contact-no-map-evidence.mjs`