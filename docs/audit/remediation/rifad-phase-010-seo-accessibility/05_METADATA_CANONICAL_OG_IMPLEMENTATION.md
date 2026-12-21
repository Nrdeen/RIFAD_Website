# Metadata, canonical & Open Graph

**Client:** `src/lib/seo-head.ts`, `src/components/SeoRouteHead.tsx`

- Updates `title`, `meta description`, `link rel=canonical`, `og:*`, optional `robots`, JSON-LD script `#rifad-jsonld-primary`.
- Listing detail uses public title/city/price only.
- Private routes: `noindex, nofollow`.

**Server shell:** `index.html` retains RIFAD default tags; client overrides per route.