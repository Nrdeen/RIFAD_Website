# Accessibility closure (014C carryover → 015A contrast)

- **Matrix:** 28 scans (public + 11 UAC + admin), methodology `scripts/rifad-014c-a11y-matrix.mjs`.
- **Before:** 71 `color-contrast` nodes, violation scan sum 12.
- **After:** **0** violations (contrast + all other rules).
- **Method:** Minimal token adjustment `--color-gold-hover` `#9A7440` → `#7A582B` (+ aligned chart/owner-console + one Header chip).

See `02_CONTRAST_BEFORE_AFTER.md` and matrices in this folder.