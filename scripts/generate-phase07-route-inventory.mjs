#!/usr/bin/env node
/**
 * Emit Phase 07 route inventory JSON from router + server route grep.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const routerTs = fs.readFileSync(path.join(ROOT, 'src', 'lib', 'router.ts'), 'utf8');
const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');

const urlMatches = [...routerTs.matchAll(/case '(\w+)':/g)].map((m) => m[1]);
const pathBlocks = [...routerTs.matchAll(/if \(first === '([^']+)'\)/g)].map((m) => m[1]);
const apiRoutes = [...serverTs.matchAll(/app\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]/g)].map(
  (m) => ({ method: m[1].toUpperCase(), path: m[2] })
);

const publicRoutes = [
  { path: '/', page: 'home', roles: ['guest', 'buyer', 'seller', 'admin'], ar: 'yes', en: 'yes' },
  { path: '/listings', page: 'listings', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/listings/:id', page: 'detail', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/breeds', page: 'breeds', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/breeders', page: 'breeders', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/pricing', page: 'pricing', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/commission', page: 'commission', roles: ['seller', 'admin'], ar: 'yes', en: 'yes' },
  { path: '/weights', page: 'weights', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/gestation-calculator', page: 'gestation', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/feast', page: 'feast', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/transport-calculator', page: 'transport', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/feed-calculator', page: 'feed', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/occasions', page: 'occasions', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/help', page: 'help', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/contact', page: 'contact', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/login', page: 'login', roles: ['guest+'], ar: 'yes', en: 'yes' },
  { path: '/register', page: 'login(register)', roles: ['guest'], ar: 'yes', en: 'yes' },
  { path: '/add', page: 'add', roles: ['seller', 'admin'], ar: 'yes', en: 'yes' },
  { path: '/dashboard/*', page: 'dashboard', roles: ['signed-in'], ar: 'yes', en: 'yes' },
  { path: '/messages', page: 'messages', roles: ['signed-in'], ar: 'yes', en: 'yes' },
  { path: '/admin/*', page: 'admin', roles: ['admin'], ar: 'yes', en: 'yes' },
];

const out = {
  generatedAt: new Date().toISOString(),
  pageViews: [...new Set(urlMatches)],
  pathSegments: [...new Set(pathBlocks)],
  publicRoutes,
  apiRouteCount: apiRoutes.length,
  apiRoutesSample: apiRoutes.slice(0, 120),
};
const dir = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-07');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, '02_PHASE_07_ROUTE_INVENTORY.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify({ ok: true, apiRouteCount: out.apiRouteCount, publicRoutes: publicRoutes.length }, null, 2));