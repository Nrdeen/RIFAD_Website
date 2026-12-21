import { BRAND } from '../../src/lib/brand';
import { buildListingSeoDescription } from './listingMeta';

export function isLikelySearchCrawler(userAgent: string): boolean {
  return /googlebot|bingbot|yandex|baiduspider|duckduckbot|slurp|facebookexternalhit|twitterbot|linkedinbot|whatsapp|telegrambot|applebot/i.test(
    userAgent
  );
}

export function shouldServeListingCrawlerHtml(req: {
  headers: Record<string, string | string[] | undefined>;
  query: Record<string, unknown>;
}): boolean {
  const ua = String(req.headers['user-agent'] || '');
  if (String(req.query['seo-crawler'] ?? '') === '1') return true;
  if (req.headers['x-seo-crawler'] === '1') return true;
  return isLikelySearchCrawler(ua);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderListingCrawlerHtml(opts: {
  publicOrigin: string | null;
  listing: {
    id: string;
    title: string;
    description?: string;
    city?: string;
    breedName?: string;
    priceAmount?: number;
    quantity?: number;
    imageUrl?: string | null;
  };
  jsonLd?: Record<string, unknown>;
}): string {
  const title = `${opts.listing.title} | ${BRAND.nameAr}`;
  const desc = buildListingSeoDescription(opts.listing);
  const canonical =
    opts.publicOrigin != null
      ? `${opts.publicOrigin.replace(/\/$/, '')}/listings/${encodeURIComponent(opts.listing.id)}`
      : `/listings/${encodeURIComponent(opts.listing.id)}`;
  const spaLink = canonical;
  const jsonLd =
    opts.jsonLd && opts.publicOrigin
      ? `<script type="application/ld+json">${JSON.stringify(opts.jsonLd).replace(/</g, '\\u003c')}</script>`
      : '';
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8"/>
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(desc)}"/>
<link rel="canonical" href="${escapeHtml(canonical.startsWith('http') ? canonical : spaLink)}"/>
<meta property="og:title" content="${escapeHtml(title)}"/>
<meta property="og:description" content="${escapeHtml(desc)}"/>
<meta property="og:type" content="product"/>
${jsonLd}
</head>
<body>
<main>
<h1>${escapeHtml(opts.listing.title)}</h1>
<p>${escapeHtml(desc)}</p>
<p><a href="${escapeHtml(spaLink)}">عرض الإعلان على ${escapeHtml(BRAND.nameAr)}</a></p>
</main>
</body>
</html>`;
}