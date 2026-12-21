#!/usr/bin/env node
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir =
  process.env.PHASE05A_SHOTS_DIR ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-05a', 'screenshots');
fs.mkdirSync(outDir, { recursive: true });

const base = (process.env.APP_BASE_URL || 'http://127.0.0.1:3002').replace(/\/$/, '');
const mode = process.env.PHASE05A_SERVER_MODE || 'dev_guest';
const locale = process.env.PHASE05A_LOCALE || 'ar';

const results = { base, mode, locale, shots: [], checks: [] };

async function shot(page, name) {
  const file = path.join(outDir, name);
  await page.screenshot({ path: file, fullPage: false });
  results.shots.push(file);
}

async function run(label, contextOpts) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ ...contextOpts, locale: locale === 'en' ? 'en-US' : 'ar-SA' });
  const page = await context.newPage();
  try {
    if (locale === 'en') {
      await page.addInitScript(() => {
        try {
          localStorage.setItem('mirbah_locale', 'en');
        } catch {}
      });
    }
    await page.goto(`${base}/`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await page.waitForTimeout(1200);

    const statusRes = await page.request.get(`${base}/api/v1/ai/status`);
    const statusJson = await statusRes.json();
    results.checks.push({ id: `${label}_status`, mode, guestAccess: statusJson.guestAccess, aiMode: statusJson.mode });

    if (mode === 'prod_guest') {
      const chat = await page.request.post(`${base}/api/v1/ai/chat`, {
        data: { message: 'test', history: [] },
      });
      results.checks.push({ id: `${label}_guest_chat`, status: chat.status() });
    }

    const launcher = page.getByTestId('ai-assistant-launcher');
    await launcher.waitFor({ state: 'visible', timeout: 25_000 });
    await launcher.click();
    await page.waitForTimeout(1000);
    await shot(page, `${label}-${mode}-open.png`);

    const bodyBox = await page.locator('[data-testid="ai-assistant-launcher"]').boundingBox();
    results.checks.push({ id: `${label}_launcher_box`, width: bodyBox?.width, height: bodyBox?.height });

    // Runs in the browser context; Node ESLint does not type-check evaluate bodies.
    const drawerHeight = await page.evaluate(() => {
      const el = globalThis.document?.querySelector('.aiw-shell, [class*="aiw-"]');
      return el ? el.getBoundingClientRect().height : 0;
    });
    results.checks.push({ id: `${label}_drawer_height`, drawerHeight, viewport: contextOpts.viewport });
  } catch (err) {
    results.checks.push({ id: `${label}_error`, error: String(err?.message || err) });
  } finally {
    await browser.close();
  }
}

const tag = `${locale}-${mode}`;
await run(`desktop-${tag}`, { viewport: { width: 1280, height: 900 } });
await run(`mobile-${tag}`, devices['Pixel 5']);

results.finishedAt = new Date().toISOString();
const jsonOut = path.join(outDir, `playwright-phase05a-${mode}-${locale}.json`);
fs.writeFileSync(jsonOut, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));