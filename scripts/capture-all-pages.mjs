import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
const BASE = process.env.APP_BASE_URL || process.env.MIRBAH_BASE_URL;
if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}
const VIEWPORT = { width: 1440, height: 900 };

const STORE_MEDIA = path.resolve(
  'C:/Users/nrdan/AppData/Local/Cursor/AgentStores/cursor_agent_stores/bc-03e9f242-650d-48d4-baaa-f402c52a0927/files/media'
);
const OUT_DIR = path.join(STORE_MEDIA, 'saudiproje-pages-tmp');
const ZIP_PATH = path.join(STORE_MEDIA, 'saudiproje-pages.zip');
const DESKTOP_ZIP = 'C:/Users/nrdan/Desktop/saudiproje-pages.zip';

const DASHBOARD_TABS = [
  'command',
  'my-listings',
  'financials',
  'profile',
  'favorites',
  'likes',
  'messages',
  'subscription',
  'settings',
  'notifications',
  'analytics',
];

const ADMIN_SECTIONS = [
  'overview',
  'listings',
  'catalog',
  'users',
  'verification',
  'moderation',
  'commissions',
  'content',
  'design',
  'inquiries',
  'audit',
];

const OCCASION_SLUGS = ['aqiqa', 'ramadan-eid', 'hospitality', 'breeding-sires'];

function slugifyRoute(routePath) {
  let name = routePath === '/' ? 'home' : routePath.replace(/^\//, '').replace(/[/?&=]/g, '_');
  if (name.length > 120) name = name.slice(0, 120);
  return name || 'root';
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res.json();
}

async function registerSellerSession() {
  const phone = `05${String(Date.now()).slice(-8)}`;
  const body = {
    name: 'Screenshot Seller',
    phone,
    password: 'TestPass123!xy',
    role: 'seller',
  };
  const res = await fetch(`${BASE}/api/v1/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: BASE,
      Referer: `${BASE}/register`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`register failed ${res.status}: ${t.slice(0, 200)}`);
  }
  const setCookie = res.headers.getSetCookie?.() || [];
  const cookies = [];
  for (const line of setCookie) {
    const [pair] = line.split(';');
    const eq = pair.indexOf('=');
    if (eq < 0) continue;
    cookies.push({
      name: pair.slice(0, eq).trim(),
      value: pair.slice(eq + 1).trim(),
      url: BASE,
    });
  }
  return cookies;
}

async function buildRoutes() {
  const listingsRes = await fetchJson(`${BASE}/api/v1/listings?limit=50`);
  const listingIds = (listingsRes.listings || []).map((l) => l.id);
  const bootstrap = await fetchJson(`${BASE}/api/v1/bootstrap`);
  const sellerIds = (bootstrap.sellers || []).map((s) => s.userId);

  const staticPaths = [
    '/',
    '/listings',
    '/services',
    '/breeds',
    '/prices',
    '/breeders',
    '/sellers',
    '/pricing',
    '/commission',
    '/weights',
    '/gestation-calculator',
    '/gestation',
    '/tools/gestation-calculator',
    '/feast',
    '/transport-calculator',
    '/transport',
    '/feed-calculator',
    '/feed',
    '/occasions',
    '/how',
    '/help',
    '/faq',
    '/about',
    '/rules',
    '/privacy',
    '/terms',
    '/policies',
    '/contact',
    '/login',
    '/register',
    '/login?mode=register',
    '/add',
    '/messages',
    '/dashboard',
    '/admin',
    '/nasl-secure-admin',
    '/profile',
    '/command-center',
    '/seller-dashboard',
    '/reports',
    '/subscription',
  ];

  for (const slug of OCCASION_SLUGS) {
    staticPaths.push(`/occasions/${slug}`);
  }

  for (const id of listingIds) {
    staticPaths.push(`/listings/${id}`);
    staticPaths.push(`/listing/${id}`);
    staticPaths.push(`/?listing=${id}`);
  }

  for (const id of sellerIds) {
    staticPaths.push(`/sellers/${id}`);
    staticPaths.push(`/seller/${id}`);
  }

  for (const tab of DASHBOARD_TABS) {
    staticPaths.push(`/dashboard/${tab}`);
  }

  for (const section of ADMIN_SECTIONS) {
    staticPaths.push(`/admin/${section}`);
  }

  return [...new Set(staticPaths)];
}

async function capturePage(page, routePath, outDir) {
  const url = routePath.startsWith('/?') ? `${BASE}${routePath}` : `${BASE}${routePath}`;
  await page.goto(url, { waitUntil: 'networkidle', timeout: 90_000 });
  await page.waitForTimeout(800);
  const fileName = `${slugifyRoute(routePath)}.png`;
  const filePath = path.join(outDir, fileName);
  await page.screenshot({ path: filePath, fullPage: true });
  return fileName;
}

async function zipDirectory(sourceDir, zipPath) {
  const { execSync } = await import('node:child_process');
  const py = `
import zipfile, glob, os, sys
src = sys.argv[1]
out = sys.argv[2]
pngs = sorted(glob.glob(os.path.join(src, '*.png')))
if not pngs:
    raise SystemExit('no png files')
with zipfile.ZipFile(out, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
    for p in pngs:
        zf.write(p, arcname=os.path.basename(p))
    man = os.path.join(src, 'manifest.json')
    if os.path.exists(man):
        zf.write(man, arcname='manifest.json')
`;
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
  execSync(`python -c ${JSON.stringify(py)} "${sourceDir}" "${zipPath}"`, { stdio: 'inherit' });
}

async function main() {
  const skipPublic = process.env.SKIP_PUBLIC === '1';
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(STORE_MEDIA, { recursive: true });
  if (!skipPublic) {
    for (const f of fs.readdirSync(OUT_DIR)) {
      if (f.endsWith('.png')) fs.unlinkSync(path.join(OUT_DIR, f));
    }
  }

  const publicRoutes = await buildRoutes();
  const authOnlyPatterns = [
    /^\/dashboard(\/|$)/,
    /^\/profile$/,
    /^\/command-center$/,
    /^\/seller-dashboard$/,
    /^\/reports$/,
    /^\/subscription$/,
    /^\/add$/,
    /^\/messages(\/|$)/,
    /^\/admin(\/|$)/,
    /^\/nasl-secure-admin(\/|$)/,
    /^\/listings\/[^/]+\/edit$/,
  ];

  const unauthenticatedRoutes = publicRoutes.filter(
    (r) => !authOnlyPatterns.some((re) => re.test(r))
  );
  const authenticatedRoutes = publicRoutes.filter((r) => authOnlyPatterns.some((re) => re.test(r)));

  const skipped = [];
  const captured = [];

  const browser = await chromium.launch({ headless: true });

  if (!skipPublic) {
    const context = await browser.newContext({ viewport: VIEWPORT });
    const page = await context.newPage();
    for (const route of unauthenticatedRoutes) {
      try {
        const file = await capturePage(page, route, OUT_DIR);
        captured.push({ route, file, auth: false });
      } catch (err) {
        skipped.push({ route, reason: String(err?.message || err) });
      }
    }
    await context.close();
  }

  // Authenticated seller session
  let authCookies = [];
  try {
    authCookies = await registerSellerSession();
  } catch (err) {
    for (const route of authenticatedRoutes) {
      skipped.push({ route, reason: `no auth session: ${err.message}` });
    }
  }

  if (authCookies.length) {
    const context = await browser.newContext({ viewport: VIEWPORT });
    await context.addCookies(authCookies);
    const page = await context.newPage();
    for (const route of authenticatedRoutes) {
      if (/^\/admin(\/|$)/.test(route) || route.startsWith('/nasl-secure-admin')) {
        skipped.push({ route, reason: 'admin role required' });
        continue;
      }
      if (/\/edit$/.test(route)) {
        skipped.push({ route, reason: 'listing owner required' });
        continue;
      }
      try {
        const file = await capturePage(page, route, OUT_DIR);
        captured.push({ route, file, auth: true });
      } catch (err) {
        skipped.push({ route, reason: String(err?.message || err) });
      }
    }
    await context.close();
  }

  await browser.close();

  await zipDirectory(OUT_DIR, ZIP_PATH);
  fs.copyFileSync(ZIP_PATH, DESKTOP_ZIP);

  const manifest = {
    baseUrl: BASE,
    captured: captured.length,
    skipped: skipped.length,
    capturedRoutes: captured.map((c) => c.route),
    skippedRoutes: skipped,
    zipStore: ZIP_PATH,
    zipDesktop: DESKTOP_ZIP,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(JSON.stringify(manifest, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});