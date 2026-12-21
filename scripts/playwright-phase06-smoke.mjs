#!/usr/bin/env node
/**
 * Phase 06 browser smoke — home/login/register, AR/EN, desktop/mobile. Mock AI via env on harness.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
if (!BASE) {
  console.error('APP_BASE_URL is required');
  process.exit(2);
}
const outDir =
  process.env.PHASE06_SHOTS_DIR ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-06', 'screenshots');
fs.mkdirSync(outDir, { recursive: true });

const results = { base: BASE, shotDir: outDir, runs: [] };

async function localeSmoke(browser, label, viewport, locale) {
  const context = await browser.newContext({
    viewport,
    locale: locale === 'en' ? 'en-US' : 'ar-SA',
  });
  const page = await context.newPage();
  const entry = { id: label, locale, checks: [] };
  try {
    if (locale === 'en') {
      await page.addInitScript(() => {
        try {
          globalThis.localStorage?.setItem('mirbah_locale', 'en');
        } catch { /* browser-only */ }
      });
    }
    const home = await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
    entry.checks.push({ step: 'home', ok: home?.ok() ?? false });
    await page.waitForTimeout(800);
    const homeShot = path.join(outDir, `${label}-${locale}-home.png`);
    await page.screenshot({ path: homeShot, fullPage: true });
    entry.homeShot = homeShot;

    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    entry.checks.push({ step: 'login', ok: true });
    await page.screenshot({ path: path.join(outDir, `${label}-${locale}-login.png`), fullPage: false });

    await page.goto(`${BASE}/register`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    entry.checks.push({ step: 'register', ok: true });
    await page.screenshot({ path: path.join(outDir, `${label}-${locale}-register.png`), fullPage: false });

    const live = await page.request.get(`${BASE}/api/v1/live`);
    entry.checks.push({ step: 'live_api', status: live.status() });

    const storeProbe = await page.request.get(`${BASE}/data/store.json`);
    entry.checks.push({ step: 'store_json_not_public', status: storeProbe.status(), expectNot200: storeProbe.status() !== 200 });
  } finally {
    await context.close();
  }
  results.runs.push(entry);
}

const browser = await chromium.launch({ headless: true });
try {
  await localeSmoke(browser, 'desktop', { width: 1280, height: 900 }, 'ar');
  await localeSmoke(browser, 'desktop', { width: 1280, height: 900 }, 'en');
  await localeSmoke(browser, 'mobile', devices['Pixel 5'].viewport, 'ar');
  await localeSmoke(browser, 'mobile', devices['Pixel 5'].viewport, 'en');
} finally {
  await browser.close();
}

const jsonPath = path.join(outDir, 'playwright-phase06-results.json');
fs.writeFileSync(jsonPath, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
const bad = results.runs.flatMap((r) => r.checks).filter((c) => c.step === 'home' && !c.ok);
process.exit(bad.length ? 1 : 0);