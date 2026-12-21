#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL || 'http://127.0.0.1:3002';
const OUT_REPO = path.join(ROOT, 'docs', 'rifad-rebranding', 'screenshots');
const OUT_STORE = path.join(
  'C:',
  'Users',
  'nrdan',
  'AppData',
  'Local',
  'Cursor',
  'AgentStores',
  'cursor_agent_stores',
  'bc-03e9f242-650d-48d4-baaa-f402c52a0927',
  'files',
  'media',
  'rifad-rebrand'
);

for (const dir of [OUT_REPO, OUT_STORE]) {
  fs.mkdirSync(dir, { recursive: true });
}

const shots = [
  { name: '01-home-desktop', url: '/', viewport: { width: 1440, height: 900 } },
  { name: '02-nav-footer-desktop', url: '/', viewport: { width: 1440, height: 900 }, fullPage: true },
  { name: '03-login', url: '/auth', viewport: { width: 1440, height: 900 } },
  { name: '04-marketplace-listings', url: '/listings', viewport: { width: 1440, height: 900 } },
  { name: '05-admin-dashboard', url: '/admin', viewport: { width: 1440, height: 900 } },
  { name: '06-home-mobile', url: '/', device: 'iPhone 13' },
];

const browser = await chromium.launch();
for (const shot of shots) {
  const context = shot.device
    ? await browser.newContext({ ...devices[shot.device] })
    : await browser.newContext({ viewport: shot.viewport, locale: 'ar-SA' });
  const page = await context.newPage();
  await page.goto(`${BASE}${shot.url}`, { waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForTimeout(800);
  const buf = await page.screenshot({ fullPage: Boolean(shot.fullPage) });
  for (const dir of [OUT_REPO, OUT_STORE]) {
    fs.writeFileSync(path.join(dir, `${shot.name}.png`), buf);
  }
  await context.close();
  console.log('captured', shot.name);
}

// Customer AI widget — open if toggle exists
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-SA' });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const aiBtn = page.getByRole('button', { name: /مساعد|Assistant|ذكي/i }).first();
  if (await aiBtn.isVisible().catch(() => false)) {
    await aiBtn.click();
    await page.waitForTimeout(600);
  }
  const buf = await page.screenshot();
  for (const dir of [OUT_REPO, OUT_STORE]) {
    fs.writeFileSync(path.join(dir, '07-customer-ai.png'), buf);
  }
  await context.close();
  console.log('captured 07-customer-ai');
}

// Admin AI — section may require admin login; capture admin shell header area
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
  const ask = page.getByText(/اسأل رِفاد|Ask RIFAD/i).first();
  if (await ask.isVisible().catch(() => false)) {
    await ask.scrollIntoViewIfNeeded();
  }
  const buf = await page.screenshot();
  for (const dir of [OUT_REPO, OUT_STORE]) {
    fs.writeFileSync(path.join(dir, '08-admin-ai.png'), buf);
  }
  await context.close();
  console.log('captured 08-admin-ai');
}

await browser.close();
console.log('done', OUT_REPO);