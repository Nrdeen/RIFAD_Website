import type { MarketplaceRepository } from '../repositories/types';
import { escapeXmlText } from './xml';
import { absoluteSeoUrl } from './publicOrigin';

export const SITEMAP_LISTING_PAGE_SIZE = 2000;
export const SITEMAP_MAX_LISTING_PAGES = 25;

const STATIC_PATHS = [
  '/',
  '/listings',
  '/breeders',
  '/breeds',
  '/services',
  '/pricing',
  '/commission',
  '/occasions',
  '/how',
  '/help',
  '/about',
  '/rules',
  '/privacy',
  '/terms',
  '/contact',
  '/weights',
  '/gestation-calculator',
  '/feast',
  '/transport-calculator',
  '/feed-calculator',
];

export function buildUrlSetXml(
  publicOrigin: string,
  entries: { loc: string; lastmod?: string; changefreq?: string; priority?: string }[]
): string {
  const urls = entries
    .map((e) => {
      const loc = absoluteSeoUrl(publicOrigin, e.loc);
      if (!loc) return '';
      const parts = [`<loc>${escapeXmlText(loc)}</loc>`];
      if (e.lastmod) parts.push(`<lastmod>${escapeXmlText(e.lastmod)}</lastmod>`);
      if (e.changefreq) parts.push(`<changefreq>${escapeXmlText(e.changefreq)}</changefreq>`);
      if (e.priority) parts.push(`<priority>${escapeXmlText(e.priority)}</priority>`);
      return `<url>${parts.join('')}</url>`;
    })
    .filter(Boolean)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
}

export function buildSitemapIndexXml(
  publicOrigin: string,
  sitemapPaths: string[]
): string {
  const body = sitemapPaths
    .map((p) => {
      const loc = absoluteSeoUrl(publicOrigin, p);
      if (!loc) return '';
      return `<sitemap><loc>${escapeXmlText(loc)}</loc></sitemap>`;
    })
    .filter(Boolean)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</sitemapindex>`;
}

export function buildStaticSitemapXml(publicOrigin: string, exclude: ReadonlySet<string> = new Set()): string {
  const entries = STATIC_PATHS.filter((loc) => !exclude.has(loc)).map((loc) => ({
    loc,
    changefreq: loc === '/' ? 'daily' : 'weekly',
    priority: loc === '/' ? '1.0' : '0.6',
  }));
  return buildUrlSetXml(publicOrigin, entries);
}

function toLastmod(iso: string | Date | undefined): string | undefined {
  if (!iso) return undefined;
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 10);
}

export async function buildListingsSitemapPageXml(
  repo: MarketplaceRepository,
  publicOrigin: string,
  page: number
): Promise<string | null> {
  if (page < 1 || page > SITEMAP_MAX_LISTING_PAGES) return null;
  const offset = (page - 1) * SITEMAP_LISTING_PAGE_SIZE;
  const result = await repo.queryListings(
    {
      status: 'Published',
      sellerId: '',
      includeAllStatuses: false,
      availability: 'published',
      q: '',
      categoryId: 'all',
      subCategoryId: 'all',
      breedId: 'all',
      regionId: 'all',
      city: '',
      sex: 'all',
      verifiedOnly: false,
      vaccinatedOnly: false,
      negotiableOnly: false,
      acceptsOffersOnly: false,
      sort: 'newest',
      limit: SITEMAP_LISTING_PAGE_SIZE,
      offset,
    },
    null
  );
  if (!result.listings.length) return null;
  const entries = result.listings.map((l: { id: string; updatedAt?: string; publishedAt?: string }) => ({
    loc: `/listings/${encodeURIComponent(l.id)}`,
    lastmod: toLastmod(l.updatedAt || l.publishedAt),
    changefreq: 'weekly',
    priority: '0.7',
  }));
  return buildUrlSetXml(publicOrigin, entries);
}

export async function countListingSitemapPages(repo: MarketplaceRepository): Promise<number> {
  const probe = await repo.queryListings(
    {
      status: 'Published',
      sellerId: '',
      includeAllStatuses: false,
      availability: 'published',
      q: '',
      categoryId: 'all',
      subCategoryId: 'all',
      breedId: 'all',
      regionId: 'all',
      city: '',
      sex: 'all',
      verifiedOnly: false,
      vaccinatedOnly: false,
      negotiableOnly: false,
      acceptsOffersOnly: false,
      sort: 'newest',
      limit: 1,
      offset: 0,
    },
    null
  );
  const total = probe.totalCount ?? probe.total ?? 0;
  if (total <= 0) return 0;
  return Math.min(SITEMAP_MAX_LISTING_PAGES, Math.ceil(total / SITEMAP_LISTING_PAGE_SIZE));
}