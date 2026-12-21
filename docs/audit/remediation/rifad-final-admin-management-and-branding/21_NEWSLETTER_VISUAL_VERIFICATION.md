# 21 — Newsletter visual verification (TASK 4 §5)

## UI consistency

- **Single page heading** inside newsletter section (`<h1>`); shell duplicate strip suppressed for `newsletter-campaigns`.
- Brown/gold admin accents aligned with TASK 3: `#4E3B29` primary buttons, `#C79A54` borders, `#F5EFE4` / `#E8DCC8` surfaces.
- Dashboard **background preserved** (section uses transparent/spacing only `space-y-4`, cards `bg-white`).
- Delivery table uses brown tokens (replaced mixed CSS variables on that tab).

## Modules visible

Overview grid · Subscribers filters/list/consent · Campaigns editor/preview · Template presets · Delivery log · Settings provider/worker/mock notice.

## Manual check

`http://127.0.0.1:3002/admin/newsletter-campaigns` after admin login — no heading duplication; refresh does not blank overview stats.