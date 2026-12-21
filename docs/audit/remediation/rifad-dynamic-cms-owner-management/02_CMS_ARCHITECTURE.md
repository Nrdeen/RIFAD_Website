# 02 — CMS Architecture (RIPP-31 Dynamic CMS & Owner Self-Service)

## 1. Shape of the system

```
Admin › "التصميم وإدارة المحتوى" (src/components/admin/cms/*)
        │  JSON + CSRF + same-origin, RBAC cms:* checked on every call
        ▼
/api/v1/admin/cms/*  (server/cms/routes.ts)
        │
        ▼
CmsService (server/cms/service.ts) ── validation (src/lib/cms/validate.ts, shared with the client)
        │                         ── audit log, revisions, schedules, media rules, legal/financial review
        ▼
CmsStore: JsonCmsStore (data/cms-store.json)  |  PgCmsStore (cms_* tables, migration 0019)
        │
        ├── /api/v1/cms/public  (published only, ETag/304, Cache-Control: no-cache)
        ├── /api/v1/bootstrap   (embeds the same published config as `cms`)
        ├── crawler HTML, /sitemap-static.xml, /site.webmanifest (server/cms/seo.ts)
        └── /api/v1/cms/media/:id/:file (public only when referenced by live published content)
        ▼
CmsProvider (src/lib/cms/context.tsx) → public components (Header, Footer, HeroSearch, InnerPageBanner,
home sections, pages, pricing, services, SEO head, branding tokens, translations)
```

* One validation module (`src/lib/cms/validate.ts`) is used by the server (authoritative) and the admin (inline feedback). Documents are rebuilt field-by-field from untrusted input; unknown fields are dropped (no mass assignment).
* The public site only ever receives **published** documents filtered by their display windows (`filterPublishedForPublic`). Drafts are visible only through the admin preview endpoint.

## 2. Content documents

| Key | Admin page | Controls |
|---|---|---|
| `announcements` | الإعلانات الترويجية | Top announcement bar(s): text, CTA, icon, tone/custom colors, dismissible, devices, pages, priority, start/end, archive |
| `homeHero` | بانرات الصفحة الرئيسية | Slides (eyebrow/title/description AR/EN, 6 responsive images incl. dark, per-device focal points, overlay, alignment, CTAs, alt text, windows), carousel settings |
| `innerBanners` | بانرات الصفحات الداخلية | Shared background (light/dark, per device), focal point, heights, alignment, styles, overlay; per-page text override and dedicated image for 17 pages |
| `homeSections` | أقسام الصفحة الرئيسية | Order, visibility, devices, copy overrides, item limits, layouts, featured categories/breeds/listings/breeders, windows, 3 custom templates |
| `navigation` | التنقل والقوائم الكبيرة | Header labels/order/visibility, 4 mega menus (feature card, groups, links), mobile bottom bar |
| `branding` | الهوية البصرية / الشعارات والأيقونات | Name/tagline/description, 12 color tokens with contrast rules, theme colors, typography, radius, button style, logos (light/dark/footer/symbol), favicon, Apple/PWA icons |
| `pages` | الصفحات والمحتوى النصي | About, rules/privacy/terms/agreement (legal, versioned), how-it-works, help, promo offer dialog, quick-contact band, commission notice, page notices, empty states, rich text blocks |
| `catalog` | الفئات والسلالات | Presentation overlay for existing categories/breeds (name, description, image, icon, order, visibility, featured, archived, SEO) |
| `offerings` | عرض الباقات والخدمات | Plan presentation (name, description, badge, recommended, order, visibility, features, CTA labels) and service cards |
| `footer` | إدارة التذييل | Description, copyright, logo variant, toggles, link groups, legal links |
| `contact` | معلومات التواصل | Phone/display, WhatsApp, emails, support hours, address, social accounts |
| `translations` | اللغات والترجمة | Overrides for allow-listed public interface strings (AR/EN) |
| `seo` | تحسين محركات البحث | Global defaults and per-page title, description, OG data/image, canonical, index/noindex (20 pages) |
| `responsive` | العرض على الجوال واللوحي | Hero heights, listing grid columns, mobile typography, bottom-bar labels, compact mobile announcement |

Default documents (`src/lib/cms/defaults.ts`) reproduce the approved Tasmem4 site exactly; a unit test proves every default validates and round-trips unchanged, and the acceptance run (S20) plus the visual comparison prove the public rendering is unchanged.

## 3. Effective content resolution

For each document: **published CMS document → legacy import → approved defaults**.

* The legacy import (`src/lib/cms/legacy.ts`) reads the old `data/site-customization.json` (if present) and only carries fields that differ from the old defaults. Nothing is written at startup; the first save creates the CMS record.
* `cmsToLegacySiteCustomization` keeps the few remaining `useSiteCustomization()` consumers consistent with the CMS during the transition. The legacy PUT/reset endpoints now return `410 moved_to_cms`.

## 4. Conventions

* **Bilingual text** `{ar, en}`. Public rendering uses `pickText` (English falls back to Arabic) except for fields marked strict (`pickStrict`, e.g. support hours) and *override* fields where an empty value keeps the built-in copy (`useCmsOverride`).
* **Images** `''` (approved default) · `asset:<key>` (built-in approved artwork, `src/lib/cms/assets.ts`) · `media:<id>` (CMS library).
* **Links** validated against `CMS_ROUTE_REGISTRY` (public routes + allowed query keys/hashes), `https://` externals, or allow-listed `action:` keys (promo-offer, browse-sheep, browse-camels, explore-breeds, add-listing, how-it-works). Admin, API and internal paths are blocked. Mega menus are internal-only.
* **Placeholders** `{{commission_rate}} {{promo_days}} {{promo_sales}} {{boost_week_price}} {{phone}} {{whatsapp}} {{email}} {{site_name}}` are filled from authoritative settings at render time, so marketing copy cannot drift from real financial settings.
* **Rich text** is structured blocks (heading, paragraph, list, image, notice) with inline bold/italic/link runs — there is no HTML rendering path.

## 5. Caching and freshness

* Public config: 60 s in-process cache, invalidated immediately on any publish/unpublish/restore/schedule run, and at the next display-window boundary. Responses carry `ETag` and `Cache-Control: no-cache`; clients revalidate with `If-None-Match` (304).
* The client revalidates on tab focus/visibility, on `rifad:cms-refresh`, and at `nextRefreshAt` (start/end of a scheduled item).
* Service worker (`public/sw.js`, shell `rifad-pwa-shell-v2`) never caches `/api/`, admin or messages, and uses network-first for `/site.webmanifest` and `/theme-init.js`.
* Media files are immutable-cached only when the request carries the matching content hash (`?v=`).

## 6. Preview

`/?cms_preview=1&cms_lang=ar|en&cms_theme=light|dark&cms_at=<ISO>` loads the site with **saved drafts** (admin sessions only; `/api/v1/admin/cms/preview` requires `cms:view`). Preview responses are `no-store`, `noindex`, and are the only responses allowed to be framed (same-origin) so the admin can show desktop/tablet/mobile frames. Non-admins requesting `cms_preview=1` simply get the published site.

## 7. SEO pipeline

* Browser head: `SeoRouteHead` → `buildSeoHeadFromRoute(..., cms)` (identical output when unset).
* Crawlers: `registerCmsCrawlerRoutes` renders server HTML with title/description/OG/canonical/robots for the 20 SEO pages.
* `/sitemap-static.xml` excludes pages marked noindex; `/site.webmanifest` is generated from branding (identical to the static manifest when unchanged).

## 8. Integration with authoritative systems (no duplicates)

| Data | Authoritative owner | CMS role |
|---|---|---|
| FAQ questions/answers | Admin › الأسئلة الشائعة | Help page chrome only |
| Categories/breeds data, creation, deletion | Admin › التصنيفات والسلالات | Presentation overlay only; deletion of categories with listings now blocked (409) |
| Commission rate, promo exemption, boost prices | Admin › العمولات | Read-only placeholders; financial claims need `cms:legal` |
| Plan prices, limits, entitlements | Subscription/entitlement code | Presentation only (names, features, badges, order, CTA labels) |
| Newsletter subscriptions & campaigns | Admin › النشرة البريدية | Section copy only |
| Listings, sellers, prices index | Existing marketplace systems | Featured selection only |
