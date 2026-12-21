#!/usr/bin/env node
/* eslint-disable no-undef -- page.evaluate browser globals */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
if (!BASE) process.exit(2);

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
await page.waitForFunction(
  () => document.querySelectorAll('main').length === 1 && document.querySelector('main h1'),
  { timeout: 20_000 },
);
const axe = await new AxeBuilder({ page }).analyze();
await browser.close();
const out = path.join(ROOT, 'docs/audit/remediation/rifad-final-design-integration/artifacts/axe-smoke-home.json');
fs.writeFileSync(out, JSON.stringify({ violations: axe.violations.length, ids: axe.violations.map((v) => v.id) }, null, 2));
console.log(axe.violations.length, axe.violations.map((v) => v.id));