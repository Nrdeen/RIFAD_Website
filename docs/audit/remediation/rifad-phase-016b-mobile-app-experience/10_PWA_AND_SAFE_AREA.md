# 10 — PWA & safe area

| Asset | Path |
|-------|------|
| Manifest | `public/site.webmanifest` — 128/192/512 + maskable |
| Apple touch | `index.html` links unchanged + `apple-mobile-web-app-*` meta |
| Theme | `#291E14` / dark variant meta |
| SW | `public/sw.js` — caches only static prefixes; **never** `/api/`, admin, messages |
| Register | `src/main.tsx` production-only |

Viewport: `viewport-fit=cover` in `index.html`.