import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.APP_BASE_URL || process.env.MIRBAH_BASE_URL;
if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}
const OUT = process.env.MIRBAH_SCREENSHOTS_DIR || 'C:\\Users\\nrdan\\Desktop\\MIRBAH_CLIENT_DEMO\\07_SCREENSHOTS';

const routes = ['/', '/breeds', '/listings', '/login', '/commission', '/how'];
const viewports = [
  { tag: '1920x1080', width: 1920, height: 1080 },
  { tag: '1366x768', width: 1366, height: 768 },
  { tag: '768x1024', width: 768, height: 1024 },
  { tag: '390x844', width: 390, height: 844 },
];

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
for (const vp of viewports) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const page = await context.newPage();
  for (const route of routes) {
    const name = `${vp.tag}_${route === '/' ? 'home' : route.replace(/^\//, '').replace(/\//g, '_')}.png`;
    await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 90_000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, name), fullPage: true });
  }
  await context.close();
}
await browser.close();
console.log('SCREENSHOTS_DONE', OUT);