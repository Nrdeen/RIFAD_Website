# Medallion display fix (open silhouette)

**Cause:** UI framed the raster with `.souq-brand-mark` (circular `border-radius`, gold gradient, border, `overflow: hidden`, `mix-blend-mode: multiply`) and similar `rounded-full` wrappers in footer/about mock/admin sidebar.

**Fix:** Transparent open frame only — master PNG/WebP unchanged (819×819 RGBA). CSS + wrapper cleanup; `BrandLogo` intrinsic 819×819 with `object-contain`.

**Approval screenshots:** coordinator store `media/rifad-logo-open-silhouette-approval/`.