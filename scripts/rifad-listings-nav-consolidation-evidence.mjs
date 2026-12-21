#!/usr/bin/env node
/* eslint-disable no-undef */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL || 'http://127.0.0.1:3002';
const PHASE = process.env.RIFAD_NAV_CAPTURE_PHASE || 'refine';
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-listings-nav-categories-consolidation/screenshots',
);

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();
const axeSummary = [];

async function setLocale(lang) {
  await page.evaluate((lc) => {
    localStorage.setItem('souq-lang', lc);
    document.documentElement.lang = lc === 'en' ? 'en' : 'ar';
    document.documentElement.dir = lc === 'en' ? 'ltr' : 'rtl';
  }, lang);
}

async function gotoHome() {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 120_000 });
  await page.waitForSelector('#header', { timeout: 30_000 });
}

for (const lang of ['ar', 'en']) {
  const listingsLabel = lang === 'ar' ? 'الإعلانات' : 'Listings';

  await page.setViewportSize({ width: 1280, height: 900 });
  await gotoHome();
  await setLocale(lang);
  await page.reload({ waitUntil: 'networkidle' });

  const desktopNav = page.locator('.souq-desktop-nav');
  const categoriesTopLevel = desktopNav.getByRole('button', {
    name: lang === 'ar' ? 'الفئات' : 'Categories',
  });
  const categoriesCount = await categoriesTopLevel.count();

  const listingsTrigger = desktopNav
    .locator('.mm')
    .filter({ has: page.locator('.mm__trigger', { hasText: listingsLabel }) })
    .locator('.mm__trigger')
    .first();

  await listingsTrigger.click({ force: true });
  await page.waitForTimeout(350);
  await page.screenshot({
    path: path.join(OUT, `${PHASE}-desktop-listings-mega-${lang}-1280.png`),
    fullPage: false,
  });

  await listingsTrigger.focus();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  const axeDesk = await new AxeBuilder({ page })
    .include('#header')
    .disableRules(['color-contrast'])
    .analyze();
  axeSummary.push({
    context: `desktop-mega-${lang}`,
    violations: axeDesk.violations.length,
    ids: axeDesk.violations.map((v) => v.id),
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await gotoHome();
  await setLocale(lang);
  await page.reload({ waitUntil: 'networkidle' });

  const menuBtn = page.getByRole('button', { name: lang === 'ar' ? 'القائمة' : /Menu/i }).first();
  await menuBtn.click();
  await page.waitForTimeout(400);

  const mobileDrawer = page.locator('#mobile-nav-drawer');
  const mobileCatTopCount = await mobileDrawer
    .locator('.souq-mobile-summary')
    .filter({ hasText: lang === 'ar' ? 'الفئات' : 'Categories' })
    .count();

  const listingsRow = mobileDrawer
    .locator('.souq-mobile-summary')
    .filter({ hasText: new RegExp(listingsLabel) })
    .first();
  await listingsRow.getByRole('button').last().click();
  await page.waitForTimeout(350);
  await page.screenshot({
    path: path.join(OUT, `${PHASE}-mobile-listings-expanded-${lang}-390.png`),
    fullPage: false,
  });

  axeSummary.push({
    context: `evidence-${lang}`,
    desktopStandaloneCategoriesButtons: categoriesCount,
    mobileStandaloneCategoriesAccordions: mobileCatTopCount,
    note: 'Expect 0 standalone Categories in top nav after consolidation',
  });
}

fs.writeFileSync(path.join(OUT, 'capture-meta.json'), JSON.stringify(axeSummary, null, 2));
await browser.close();
console.log('Wrote evidence to', OUT);