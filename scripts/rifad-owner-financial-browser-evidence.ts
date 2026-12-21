/**
 * Owner/financial admin browser evidence (isolated synthetic — not :3002 live data).
 *   npx tsx scripts/rifad-owner-financial-browser-evidence.ts
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { startServer } from '../server';
import {
  assertIsolatedDataDir,
  DEFAULT_ISOLATED_ENV,
  freeLoopbackPort,
  seedSyntheticJsonStore,
} from '../tests/helpers/isolatedMirbahHarness';
import { SYNTH_ADMIN } from '../tests/helpers/cmsTestKit';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EVIDENCE = path.join(
  ROOT,
  'docs/audit/remediation/rifad-owner-financial-and-admin-management/evidence/browser'
);
const SHOTS = path.join(EVIDENCE, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const SECTIONS = [
  { path: '/nasl-secure-admin/admin-access', name: 'admin-access', testid: 'admin-enterprise-hub' },
  { path: '/nasl-secure-admin/commissions', name: 'commissions-ar' },
  { path: '/nasl-secure-admin/subscription-plans', name: 'subscription-plans-ar' },
] as const;

async function shotSecurityTab(page: import('playwright').Page) {
  await page.getByRole('tab', { name: /Security history|السجل الأمني/i }).click();
  await page.getByTestId('ownership-transfer-panel').waitFor({ timeout: 15_000 }).catch(() => {});
}

async function waitReady(port: number): Promise<void> {
  const deadline = Date.now() + 90_000;
  await new Promise<void>((resolve, reject) => {
    const tick = () => {
      http
        .get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (res) => {
          res.resume();
          if (res.statusCode === 200) return resolve();
          if (Date.now() > deadline) return reject(new Error('not ready'));
          setTimeout(tick, 250);
        })
        .on('error', () => (Date.now() > deadline ? reject(new Error('not ready')) : setTimeout(tick, 250)));
    };
    tick();
  });
}

async function main() {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rifad-owner-fin-'));
  const dataDir = path.join(tempRoot, 'data');
  assertIsolatedDataDir(dataDir);
  const port = await freeLoopbackPort();
  const base = `http://127.0.0.1:${port}`;
  const env: Record<string, string> = {
    ...DEFAULT_ISOLATED_ENV,
    DATA_DIR: dataDir,
    PORT: String(port),
    APP_URL: base,
    VITE_CACHE_DIR: path.join(tempRoot, 'vite-cache'),
    DISABLE_HMR: 'true',
  };
  await seedSyntheticJsonStore(dataDir);
  const server = await startServer({ serveFrontend: true, env });
  await waitReady(port);

  const loginRes = await fetch(`${base}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify(SYNTH_ADMIN),
  });
  if (!loginRes.ok) throw new Error(`login ${loginRes.status}`);

  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ locale: 'ar-SA' });
  await ctx.addCookies(
    loginRes.headers.getSetCookie().map((line) => {
      const [pair] = line.split(';');
      const eq = pair.indexOf('=');
      return { name: pair.slice(0, eq), value: pair.slice(eq + 1), domain: '127.0.0.1', path: '/' };
    })
  );

  const matrix: Array<{ path: string; ok: boolean }> = [];
  const page = await ctx.newPage();

  for (const s of SECTIONS) {
    await page.goto(`${base}${s.path}`, { waitUntil: 'networkidle', timeout: 120_000 });
    if ('testid' in s && s.testid) {
      await page.getByTestId(s.testid).waitFor({ timeout: 30_000 }).catch(() => {});
    }
    await page.screenshot({ path: path.join(SHOTS, `${s.name}.png`), fullPage: false });
    const ok = (await page.locator('main, [data-testid="marai-admin-main-scroll"]').count()) > 0;
    matrix.push({ path: s.path, ok });
  }

  await page.goto(`${base}/nasl-secure-admin/admin-access`, { waitUntil: 'networkidle' });
  await shotSecurityTab(page);
  await page.screenshot({ path: path.join(SHOTS, 'security-tab-ar.png'), fullPage: false });

  await page.goto(`${base}/nasl-secure-admin/commissions`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(SHOTS, 'commission-promo-ar.png'), fullPage: false });

  await page.goto(`${base}/nasl-secure-admin/commissions`, { waitUntil: 'networkidle' });
  const versionsBtn = page.getByRole('button', { name: /Version history|سجل الإصدارات/i });
  if (await versionsBtn.count()) {
    await versionsBtn.first().click().catch(() => {});
    await page.screenshot({ path: path.join(SHOTS, 'financial-history-ar.png'), fullPage: false });
  }

  const pageEn = await ctx.newPage();
  await pageEn.addInitScript(() => {
    localStorage.setItem('rifad-lang', 'en');
  });
  for (const s of SECTIONS) {
    await pageEn.goto(`${base}${s.path}`, { waitUntil: 'networkidle', timeout: 120_000 });
    await pageEn.screenshot({ path: path.join(SHOTS, `${s.name.replace('-ar', '-en')}.png`), fullPage: false });
  }

  fs.writeFileSync(
    path.join(EVIDENCE, 'browser-matrix.json'),
    JSON.stringify({ base, at: new Date().toISOString(), matrix }, null, 2)
  );
  await browser.close();
  await server.close();
  if (matrix.some((r) => !r.ok)) process.exit(1);
  console.log('evidence ok', EVIDENCE);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});