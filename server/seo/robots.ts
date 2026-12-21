import { absoluteSeoUrl } from './publicOrigin';

export function buildRobotsTxt(publicOrigin: string | null): string {
  const sitemapLine = absoluteSeoUrl(publicOrigin, '/sitemap.xml');
  const lines = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /dashboard',
    'Disallow: /messages',
    'Disallow: /profile',
    'Disallow: /login',
    'Disallow: /register',
    'Disallow: /api/',
    'Disallow: /listings/*/edit',
  ];
  if (sitemapLine) lines.push(`Sitemap: ${sitemapLine}`);
  return `${lines.join('\n')}\n`;
}