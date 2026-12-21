# Remaining production blockers

1. **APP_URL / public origin** — Sitemap and absolute canonical in XML require `APP_URL` (or production `ALLOWED_ORIGINS` + `APP_URL`). Without it, `/sitemap.xml` returns 503; client still sets canonical from `window.location.origin` at runtime.
2. **No external sitemap submission** (per ticket) — owner must submit in Search Console when domain is live.
3. **M/L synthetic datasets & full mixed-load capacity** — **deferred** from RIFAD-009A; unchanged; not required for SEO ticket but limits soak evidence.
4. **Indexing / rankings** — not claimed; crawler HTML + metadata improve discoverability only.
5. **Full WCAG 2.2 AA** — not claimed; auto axe not run; non-visual fixes only.
6. **hreflang EN** — no separate English URL scheme (lang toggle is client-only); see `09`.