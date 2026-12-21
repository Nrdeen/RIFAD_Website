/**
 * Authenticated Help Center CMS editor screenshot — isolated synthetic admin only (0593100100).
 * Does not use :3002 live store; boots ephemeral harness with Vite frontend.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { startIsolatedMirbah } from '../tests/helpers/isolatedMirbahHarness.ts';

const outDir = path.resolve('C:/Users/nrdan/Desktop/RIFAD_HELP_CENTER_SCREENSHOTS');
const outFile = 'cms-help-editor-desktop-ar-authenticated.png';
const creds = { phone: '0593100100', password: 'Synth-Admin-Pass12' };

fs.mkdirSync(outDir, { recursive: true });

const handle = await startIsolatedMirbah({
  serveFrontend: true,
  seedSynthetic: true,
  env: { DISABLE_HMR: 'true' },
});
const base = handle.baseUrl.replace(/\/$/, '');

try {
  const loginRes = await fetch(`${base}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify(creds),
  });
  if (loginRes.status !== 200) {
    throw new Error(`synthetic login failed: ${loginRes.status}`);
  }
  const loginJson = await loginRes.json();
  const setCookies = loginRes.headers.getSetCookie?.() || [];
  const cookiePairs = setCookies.length
    ? setCookies.map((c) => c.split(';')[0])
    : [(loginRes.headers.get('set-cookie') || '').split(';')[0]].filter(Boolean);

  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: 'ar-SA',
  });
  const host = new URL(base).hostname;
  const cookies = cookiePairs.map((line) => {
    const eq = line.indexOf('=');
    return {
      name: line.slice(0, eq),
      value: line.slice(eq + 1),
      domain: host,
      path: '/',
    };
  });
  await ctx.addCookies(cookies);
  if (loginJson.csrfToken) {
    await ctx.setExtraHTTPHeaders({ 'X-CSRF-Token': loginJson.csrfToken });
  }

  const page = await ctx.newPage();
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('rifad_cms_admin_subpage', 'help-center');
    } catch {
      /* */
    }
  });

  await page.goto(`${base}/nasl-secure-admin/design`, { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForTimeout(1500);

  const helpNav = page.getByRole('button', { name: /مركز المساعدة|Help Center/i });
  if (await helpNav.count()) await helpNav.first().click();
  await page.waitForTimeout(800);

  const articleTab = page.getByRole('button', { name: /المقالات|Articles/i }).first();
  if (await articleTab.count()) await articleTab.click();
  await page.waitForTimeout(600);

  const editorSignals = [
    page.locator('text=/المقالات|Articles/i'),
    page.locator('text=/helpCenter|help-center|hc_art/i'),
    page.getByRole('button', { name: /نشر|Publish/i }),
    page.getByRole('button', { name: /معاينة|Preview/i }),
  ];
  let visible = 0;
  for (const loc of editorSignals) {
    if (await loc.count()) visible += 1;
  }
  const gate = await page.locator('text=/تسجيل الدخول|Sign in|AdminLogin/i').count();
  if (gate > 0 && visible < 2) {
    throw new Error('CMS login gate still visible — editor not authenticated');
  }

  await page.screenshot({ path: path.join(outDir, outFile), fullPage: false });
  await browser.close();

  console.log(
    JSON.stringify(
      {
        ok: true,
        file: outFile,
        path: path.join(outDir, outFile),
        baseUrl: base,
        editorSignalsMatched: visible,
        isolated: true,
      },
      null,
      2
    )
  );
} finally {
  await handle.close();
}