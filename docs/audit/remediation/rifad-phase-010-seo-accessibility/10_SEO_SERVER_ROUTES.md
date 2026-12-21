# SEO server routes

| Path | Handler |
|------|---------|
| `/robots.txt` | `registerSeoRoutes` |
| `/sitemap.xml` | Sitemap index |
| `/sitemap-static.xml` | Public marketing routes |
| `/sitemap-listings-:page.xml` | Published listings |
| `/api/v1/seo/public-config` | Origin + flags |
| `/listings/:id` | Crawler HTML (conditional) |

Registered in `server.ts` before SPA fallback.