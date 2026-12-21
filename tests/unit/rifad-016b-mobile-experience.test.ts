import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  filterPhoneCountries,
  listPhoneCountries,
  normalizePhoneToE164,
  DEFAULT_PHONE_COUNTRY,
} from '../../src/lib/phone-e164';
import {
  GULF_PHONE_COUNTRIES,
  sortPhoneCountriesWithGulfPin,
} from '../../src/lib/phone-country-order';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('016B: default phone country remains SA', () => {
  assert.equal(DEFAULT_PHONE_COUNTRY, 'SA');
});

test('016B: Gulf countries pin to top in stable order', () => {
  const sorted = sortPhoneCountriesWithGulfPin(listPhoneCountries('en'));
  assert.deepEqual(
    sorted.slice(0, GULF_PHONE_COUNTRIES.length).map((c) => c.code),
    [...GULF_PHONE_COUNTRIES],
  );
});

test('016B: country search matches ISO, dial, English and Arabic names', () => {
  const countries = listPhoneCountries('ar');
  const byEn = filterPhoneCountries(countries, 'united');
  assert.ok(byEn.some((c) => c.code === 'AE'));
  const byIso = filterPhoneCountries(countries, 'sa');
  assert.ok(byIso.some((c) => c.code === 'SA'));
  const byDial = filterPhoneCountries(countries, '+966');
  assert.ok(byDial.some((c) => c.code === 'SA'));
});

test('016B: E.164 normalization unchanged for Saudi mobile', () => {
  assert.equal(normalizePhoneToE164('0501234567', 'SA'), '+966501234567');
});

test('016B: bundled GCC flag SVG assets exist', () => {
  for (const code of GULF_PHONE_COUNTRIES) {
    const p = path.join(root, 'public', 'assets', 'phone-flags', `${code}.svg`);
    assert.ok(fs.existsSync(p), `missing ${p}`);
  }
});

test('016B: PWA manifest includes maskable 192 and 512 icons', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, 'public', 'site.webmanifest'), 'utf8'),
  ) as { icons: Array<{ sizes: string; purpose?: string }> };
  const sizes = manifest.icons.map((i) => i.sizes);
  assert.ok(sizes.some((s) => s.includes('192')));
  assert.ok(sizes.some((s) => s.includes('512')));
  assert.ok(
    manifest.icons.some((i) => (i.purpose || '').includes('maskable')),
    'maskable icon expected',
  );
});

test('016B: service worker excludes API and auth-like paths', () => {
  const sw = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');
  assert.match(sw, /\/api\//);
  assert.match(sw, /admin/);
  assert.match(sw, /messages/);
});

test('016B: mobile design tokens declared in global CSS', () => {
  const css = fs.readFileSync(path.join(root, 'src', 'index.css'), 'utf8');
  assert.match(css, /--rifad-page-pad-mobile:\s*16px/);
  assert.match(css, /--rifad-touch-target:\s*44px/);
});

test('016B: IntlPhoneField uses ISO code in source (not emoji-only trigger)', () => {
  const src = fs.readFileSync(path.join(root, 'src', 'components', 'IntlPhoneField.tsx'), 'utf8');
  assert.match(src, /font-mono.*selected\.code/s);
  assert.match(src, /mobile-sheet-enter|Country code/);
});

test('016B: bottom nav marketplace labels', () => {
  const i18n = fs.readFileSync(path.join(root, 'src', 'lib', 'i18n.tsx'), 'utf8');
  assert.match(i18n, /bottomNavListings:\s*'Marketplace'/);
  assert.match(i18n, /bottomNavListings:\s*'السوق'/);
});