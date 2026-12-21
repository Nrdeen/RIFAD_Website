/* eslint-disable no-undef -- browser globals inside Playwright init scripts */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:3002';
const outDir = path.resolve('C:/Users/nrdan/Desktop/RIFAD_HELP_CENTER_SCREENSHOTS');
const synthAdmin = { phone: '0593100100', password: 'Synth-Admin-Pass12' };

fs.mkdirSync(outDir, { recursive: true });

const shots = [
  { file: 'help-home-desktop-ar-light.png', url: '/help', viewport: { width: 1280, height: 900 }, lang: 'ar', theme: 'light' },
  { file: 'help-home-desktop-en-light.png', url: '/help', viewport: { width: 1280, height: 900 }, lang: 'en', theme: 'light' },
  { file: 'help-home-mobile-en-light.png', url: '/help', viewport: { width: 390, height: 844 }, lang: 'en', theme: 'light' },
  { file: 'help-home-desktop-ar-dark.png', url: '/help', viewport: { width: 1280, height: 900 }, lang: 'ar', theme: 'dark' },
  { file: 'help-category-listings-desktop-ar-light.png', url: '/help/c/listings', viewport: { width: 1280, height: 900 }, lang: 'ar', theme: 'light' },
  { file: 'help-article-commission-desktop-ar-light.png', url: '/help/a/commission-after-sale', viewport: { width: 1280, height: 900 }, lang: 'ar', theme: 'light' },
  { file: 'help-article-commission-mobile-en-light.png', url: '/help/a/commission-after-sale', viewport: { width: 390, height: 844 }, lang: 'en', theme: 'light' },
  { file: 'how-buyer-desktop-en-light.png', url: '/how', viewport: { width: 1280, height: 900 }, lang: 'en', theme: 'light', tab: /buyer/i },
  { file: 'how-seller-desktop-en-light.png', url: '/how', viewport: { width: 1280, height: 900 }, lang: 'en', theme: 'light', tab: /seller/i },
  { file: 'how-breeder-desktop-en-light.png', url: '/how', viewport: { width: 1280, height: 900 }, lang: 'en', theme: 'light', tab: /breeder/i },
  { file: 'how-buyer-desktop-en-dark.png', url: '/how', viewport: { width: 1280, height: 900 }, lang: 'en', theme: 'dark', tab: /buyer/i },
  { file: 'how-breeder-mobile-ar-light.png', url: '/how', viewport: { width: 390, height: 844 }, lang: 'ar', theme: 'light', tab: /مرب/ },
  { file: 'onboarding-add-listing-mobile-ar-light.png', url: '/add', viewport: { width: 390, height: 844 }, lang: 'ar', theme: 'light' },
];

async function trySynthLogin(request) {
  const origin = base.replace(/\/$/, '');
  const res = await request.post(`${base}/api/v1/auth/login`, {
    data: synthAdmin,
    headers: { 'Content-Type': 'application/json', Origin: origin },
  });
  if (res.status() !== 200) return null;
  const headers = await res.headersArray();
  const cookies = headers.filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value.split(';')[0]);
  return cookies.join('; ');
}

const browser = await chromium.launch();

for (const cfg of shots) {
  const ctx = await browser.newContext({
    viewport: cfg.viewport,
    locale: cfg.lang === 'en' ? 'en-US' : 'ar-SA',
    colorScheme: cfg.theme,
  });
  await ctx.addInitScript((lang) => {
    window.localStorage.setItem('souq-lang', lang);
    if (lang === 'en') {
      document.documentElement.lang = 'en';
      document.documentElement.dir = 'ltr';
    } else {
      document.documentElement.lang = 'ar';
      document.documentElement.dir = 'rtl';
    }
  }, cfg.lang);
  const page = await ctx.newPage();
  await page.goto(`${base}${cfg.url}`, { waitUntil: 'networkidle', timeout: 120000 });
  if (cfg.tab) {
    const tab = page.getByRole('tab', { name: cfg.tab });
    if (await tab.count()) await tab.first().click();
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(outDir, cfg.file), fullPage: false });
  await ctx.close();
}

const cmsCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ar-SA' });
const cookie = await trySynthLogin(cmsCtx.request);
if (cookie) {
  await cmsCtx.addCookies([
    {
      name: cookie.split('=')[0],
      value: cookie.split('=').slice(1).join('='),
      url: base,
    },
  ]);
}
const cmsPage = await cmsCtx.newPage();
await cmsPage.addInitScript(() => {
  try {
    sessionStorage.setItem('rifad_cms_admin_subpage', 'help-center');
  } catch {
    /* private mode */
  }
});
await cmsPage.goto(`${base}/nasl-secure-admin/design`, { waitUntil: 'networkidle', timeout: 120000 });
await cmsPage.waitForTimeout(1200);
const editorVisible = (await cmsPage.locator('text=/Help Center|مركز المساعدة/i').count()) > 0;
await cmsPage.screenshot({
  path: path.join(outDir, editorVisible ? 'cms-help-editor-desktop-ar-authenticated.png' : 'cms-design-hub-login-or-gate.png'),
  fullPage: false,
});
await cmsCtx.close();
await browser.close();

const files = fs.readdirSync(outDir).filter((f) => f.endsWith('.png'));
console.log(JSON.stringify({ outDir, pngCount: files.length, files }, null, 2));