# 02 — Favicon & PWA (symbol only)

Icons are cropped from the **animal medallion** portion of the unified master (not the full horizontal lockup squeezed into a square).

| File | Size | Source |
|------|------|--------|
| `favicon-16.png` | 16×16 | `rifad-official-symbol-master.png` |
| `favicon-32.png` | 32×32 | same |
| `apple-touch-icon-180.png` | 180×180 | same |
| `pwa-512.png` | 512×512 | same |
| `rifad-official-symbol-{128,256}.{png,webp}` | UI compact squares | same |

**Meta / manifest**

- `index.html` — `link rel="icon"` (16, 32), `apple-touch-icon` (180)
- `index.html` — `og:image` + `twitter:image` → horizontal `rifad-official-logo-512.png`
- `public/site.webmanifest` — `pwa-512.png` (paths unchanged)

**Regenerate:** `python scripts/rifad-official-logo-final-adopt.py` → updates `MASTER_CHECKSUM.json`