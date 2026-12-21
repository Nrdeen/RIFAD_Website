import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { resolveImageRef } from '../../src/lib/cms/runtime';
import { SEO_PAGE_PATHS } from '../../src/lib/cms/defaults';
import { resolveCmsSeo } from '../../src/lib/cms/seo';
import { SEO_PAGE_KEYS, type CmsPublicConfig, type SeoPageKey } from '../../src/lib/cms/types';
import { shouldServeListingCrawlerHtml } from '../seo/crawlerHtml';
import { absoluteSeoUrl } from '../seo/publicOrigin';
import type { CmsService } from './service';

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function absolute(origin: string | null, ref: string): string | null {
  if (!ref) return null;
  if (/^https?:\/\//.test(ref)) return ref;
  return absoluteSeoUrl(origin, ref) ?? ref;
}

/** Server-rendered metadata for crawlers on CMS-managed public pages (social cards and search bots). */
export function renderStaticPageCrawlerHtml(config: CmsPublicConfig, key: SeoPageKey, origin: string | null): string {
  const seo = resolveCmsSeo(key, 'ar', config.docs.seo);
  const image = resolveImageRef(seo.ogImageRef || 'asset:og-default', config.media);
  const canonical = absoluteSeoUrl(origin, seo.canonicalPath) ?? seo.canonicalPath;
  const imageUrl = image ? absolute(origin, image.src) : null;
  const twitterCard = config.docs.seo.global.twitterCard;
  const links = SEO_PAGE_KEYS.filter((k) => k !== key)
    .map((k) => `<li><a href="${escapeHtml(SEO_PAGE_PATHS[k])}">${escapeHtml(resolveCmsSeo(k, 'ar', config.docs.seo).title)}</a></li>`)
    .join('');
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8"/>
<title>${escapeHtml(seo.title)}</title>
<meta name="description" content="${escapeHtml(seo.description)}"/>
<link rel="canonical" href="${escapeHtml(canonical)}"/>
${seo.index ? '' : '<meta name="robots" content="noindex, nofollow"/>'}
<meta property="og:title" content="${escapeHtml(seo.ogTitle)}"/>
<meta property="og:description" content="${escapeHtml(seo.ogDescription)}"/>
<meta property="og:type" content="website"/>
<meta property="og:url" content="${escapeHtml(canonical)}"/>
${imageUrl ? `<meta property="og:image" content="${escapeHtml(imageUrl)}"/>` : ''}
<meta name="twitter:card" content="${escapeHtml(twitterCard)}"/>
${imageUrl ? `<meta name="twitter:image" content="${escapeHtml(imageUrl)}"/>` : ''}
</head>
<body>
<main>
<h1>${escapeHtml(seo.title)}</h1>
<p>${escapeHtml(seo.description)}</p>
<nav><ul>${links}</ul></nav>
</main>
</body>
</html>`;
}

export function registerCmsCrawlerRoutes(app: express.Express, deps: { cms: CmsService; publicOrigin: string | null }) {
  for (const key of SEO_PAGE_KEYS) {
    const pagePath = SEO_PAGE_PATHS[key];
    app.get(pagePath, (req, res, next) => {
      if (!shouldServeListingCrawlerHtml(req)) return next();
      void deps.cms
        .getPublicConfig()
        .then(({ payload }) => {
          res.type('text/html; charset=utf-8');
          res.setHeader('Cache-Control', 'public, max-age=300');
          res.send(renderStaticPageCrawlerHtml(payload, key, deps.publicOrigin));
        })
        .catch(next);
    });
  }
}

/** Paths whose owner SEO settings disable indexing (excluded from the static sitemap). */
export async function cmsNoindexPaths(cms: CmsService): Promise<Set<string>> {
  const { payload } = await cms.getPublicConfig();
  const out = new Set<string>();
  for (const key of SEO_PAGE_KEYS) {
    if (payload.docs.seo.pages[key]?.index === false) out.add(SEO_PAGE_PATHS[key]);
  }
  return out;
}

function readStaticManifest(): Record<string, unknown> {
  for (const candidate of [path.resolve('dist/site.webmanifest'), path.resolve('public/site.webmanifest')]) {
    try {
      return JSON.parse(fs.readFileSync(candidate, 'utf8')) as Record<string, unknown>;
    } catch {
      // try next
    }
  }
  return {};
}

/**
 * Web app manifest built from published branding. With default branding it is byte-equivalent to
 * the approved static manifest; custom PWA icons use versioned media URLs so caches refresh safely.
 */
export function buildCmsManifest(config: CmsPublicConfig): Record<string, unknown> {
  const base = readStaticManifest();
  const branding = config.docs.branding;
  const manifest: Record<string, unknown> = { ...base };
  const isDefaultName = branding.name.ar === 'رِفاد' && branding.tagline.ar === 'سوق الحلال والحيوانات';
  if (!isDefaultName) {
    manifest.name = `${branding.name.ar} — ${branding.tagline.ar}`.slice(0, 80);
    manifest.short_name = branding.name.ar.slice(0, 24);
  }
  if (branding.themeColorLight !== '#291E14') manifest.theme_color = branding.themeColorLight;
  const icons = Array.isArray(base.icons) ? [...(base.icons as Array<Record<string, unknown>>)] : [];
  const replace = (ref: string, size: string) => {
    const img = resolveImageRef(ref, config.media);
    if (!img || !img.mediaId) return;
    const idx = icons.findIndex((i) => String(i.sizes).startsWith(size));
    const entry = { src: img.src, sizes: `${size}x${size}`, type: config.media[img.mediaId]?.mime || 'image/png', purpose: 'any maskable' };
    if (idx >= 0) icons[idx] = entry;
    else icons.push(entry);
  };
  replace(branding.pwaIcon192, '192');
  replace(branding.pwaIcon512, '512');
  manifest.icons = icons;
  return manifest;
}

export function registerCmsManifestRoute(app: express.Express, cms: CmsService) {
  app.get('/site.webmanifest', (_req, res, next) => {
    void cms
      .getPublicConfig()
      .then(({ payload }) => {
        res.type('application/manifest+json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(JSON.stringify(buildCmsManifest(payload), null, 2));
      })
      .catch(next);
  });
}
