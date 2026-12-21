# Crawler HTML shell

**Module:** `server/seo/crawlerHtml.ts`  
**Route:** `GET /listings/:id` registered before SPA; calls `next()` for normal browsers.

**Triggers:** Known bot User-Agent, `?seo-crawler=1`, or `X-Seo-Crawler: 1`.

**Content:** H1, description, link to SPA URL, optional Product JSON-LD when `APP_URL` set. No phone/PII.