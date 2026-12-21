# Public origin, sitemap & robots

- **Origin:** `config.appOrigin` from `APP_URL` only (`server/seo/publicOrigin.ts`). Never derived from `Host`.
- **robots.txt:** `server/seo/robots.ts` — disallow admin, dashboard, messages, auth, API.
- **Sitemap:** index → `sitemap-static.xml` + `sitemap-listings-{n}.xml` (2000 URLs/page, max 25 pages).
- **503** when `APP_URL` unset (documented in `20`).