import type express from 'express';
import type { AppConfig } from '../config';
import type { MarketplaceRepository } from '../repositories/types';
function asyncHandler(
  fn: (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<unknown>
): express.RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
import { buildListingProductJsonLd } from './listingMeta';
import { buildRobotsTxt } from './robots';
import { resolvePublicSeoOrigin } from './publicOrigin';
import {
  buildListingsSitemapPageXml,
  buildSitemapIndexXml,
  buildStaticSitemapXml,
  countListingSitemapPages,
} from './sitemap';
import { renderListingCrawlerHtml, shouldServeListingCrawlerHtml } from './crawlerHtml';

function querySuffix(req: express.Request): string {
  return req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
}

function registerLegacyListingRedirects(app: express.Express): void {
  app.get('/listing', (req, res) => {
    res.redirect(301, `/listings${querySuffix(req)}`);
  });
  app.get('/listing/:listingId/edit', (req, res) => {
    res.redirect(301, `/listings/${encodeURIComponent(String(req.params.listingId))}/edit`);
  });
  app.get('/listing/:listingId', (req, res) => {
    res.redirect(301, `/listings/${encodeURIComponent(String(req.params.listingId))}${querySuffix(req)}`);
  });
}

function registerListingCrawlerRoute(
  app: express.Express,
  deps: { repo: MarketplaceRepository; publicOrigin: string | null }
): void {
  const { repo, publicOrigin } = deps;
  app.get(
    '/listings/:listingId',
    asyncHandler(async (req, res, next) => {
      const rawId = String(req.params.listingId || '');
      if (!rawId || rawId === 'edit' || rawId.includes('.')) return next();
      if (!shouldServeListingCrawlerHtml(req)) return next();
      const listing = await repo.getListingById(rawId, null);
      if (!listing || listing.status !== 'Published') return next();
      const imageUrl =
        Array.isArray(listing.images) && listing.images.length > 0
          ? listing.images[0]?.url ?? null
          : null;
      const jsonLd =
        publicOrigin != null
          ? buildListingProductJsonLd(publicOrigin, {
              id: listing.id,
              title: listing.title,
              description: listing.description,
              city: listing.city,
              priceAmount: listing.priceAmount,
              currency: listing.currency,
              imageUrl,
              publishedAt: listing.publishedAt,
              updatedAt: listing.updatedAt,
            })
          : undefined;
      res.type('text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.send(
        renderListingCrawlerHtml({
          publicOrigin,
          listing: {
            id: listing.id,
            title: listing.title,
            description: listing.description,
            city: listing.city,
            breedName: (listing as { breedName?: string }).breedName,
            priceAmount: listing.priceAmount,
            quantity: listing.quantity,
            imageUrl,
          },
          jsonLd,
        })
      );
    })
  );
}

export function registerSeoRoutes(
  app: express.Express,
  deps: {
    config: AppConfig;
    repo: MarketplaceRepository;
    /** Public paths the owner marked "do not index" in the CMS. */
    staticSitemapExclude?: () => Promise<Set<string>>;
  }
): void {
  const { config, repo } = deps;
  const publicOrigin = resolvePublicSeoOrigin(config);

  registerLegacyListingRedirects(app);
  registerListingCrawlerRoute(app, { repo, publicOrigin });

  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildRobotsTxt(publicOrigin));
  });

  app.get(
    '/sitemap.xml',
    asyncHandler(async (_req, res) => {
      if (!publicOrigin) {
        res.status(503).type('text/plain').send('Sitemap requires APP_URL to be configured.');
        return;
      }
      const listingPages = await countListingSitemapPages(repo);
      const maps = ['/sitemap-static.xml'];
      for (let p = 1; p <= listingPages; p++) maps.push(`/sitemap-listings-${p}.xml`);
      res.type('application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      res.send(buildSitemapIndexXml(publicOrigin, maps));
    })
  );

  app.get(
    '/sitemap-static.xml',
    asyncHandler(async (_req, res) => {
      if (!publicOrigin) {
        res.status(503).type('text/plain').send('Sitemap requires APP_URL.');
        return;
      }
      const exclude = deps.staticSitemapExclude ? await deps.staticSitemapExclude() : new Set<string>();
      res.type('application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buildStaticSitemapXml(publicOrigin, exclude));
    })
  );

  app.get(
    '/sitemap-listings-:page.xml',
    asyncHandler(async (req, res) => {
      if (!publicOrigin) {
        res.status(503).type('text/plain').send('Sitemap requires APP_URL.');
        return;
      }
      const page = Number.parseInt(String(req.params.page), 10);
      const xml = await buildListingsSitemapPageXml(repo, publicOrigin, page);
      if (!xml) {
        res.status(404).type('text/plain').send('Not found');
        return;
      }
      res.type('application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      res.send(xml);
    })
  );

  app.get(
    '/api/v1/seo/public-config',
    (_req, res) => {
      res.json({
        publicOrigin,
        brand: { nameAr: 'رِفاد', nameEn: 'RIFAD' },
        sitemapEnabled: Boolean(publicOrigin),
      });
    }
  );

}