#!/usr/bin/env node
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = (process.env.APP_BASE_URL || 'http://127.0.0.1:3002').replace(/\/$/, '');
const outDir =
  process.env.PHASE05_SHOTS_DIR ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-05', 'screenshots');
fs.mkdirSync(outDir, { recursive: true });

const results = { base, shots: [], checks: [] };

async function shot(page, name) {
  const file = path.join(outDir, name);
  await page.screenshot({ path: file, fullPage: true });
  results.shots.push(file);
}

async function runViewport(label, contextOpts) {
  const browser = await chromium.launch();
  const context = await browser.newContext(contextOpts);
  const page = await context.newPage();
  try {
    await page.goto(`${base}/`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForTimeout(1500);

    const launcher = page.getByTestId('ai-assistant-launcher');
    await launcher.waitFor({ state: 'visible', timeout: 20_000 });
    await launcher.click();
    await page.waitForTimeout(800);
    await shot(page, `${label}-guest-ai-open.png`);

    const statusRes = await page.request.get(`${base}/api/v1/ai/status`);
    const statusJson = await statusRes.json();
    results.checks.push({
      id: `${label}_guest_status`,
      guestAccess: statusJson.guestAccess,
      mode: statusJson.mode,
    });

    await browser.close();
    return { ok: true };
  } catch (err) {
    await browser.close();
    results.checks.push({ id: `${label}_error`, error: String(err?.message || err) });
    return { ok: false };
  }
}

await runViewport('desktop', { viewport: { width: 1280, height: 900 } });
await runViewport('mobile', devices['Pixel 5']);

results.finishedAt = new Date().toISOString();
const jsonOut = path.join(outDir, 'playwright-phase05-results.json');
fs.writeFileSync(jsonOut, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));