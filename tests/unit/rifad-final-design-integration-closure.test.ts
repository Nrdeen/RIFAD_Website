import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

const root = process.cwd();

test('final design closure: production api client not replaced by Tasmem4 mock', () => {
  const api = readFileSync(resolve(root, 'src/lib/api.ts'), 'utf8');
  assert.equal(api.includes('rifadMockApiPlugin'), false);
  assert.equal(api.includes('preview/'), false);
  const hash = createHash('sha256').update(api).digest('hex').toUpperCase();
  assert.equal(
    hash,
    'C7DBCBB5668F10E64D3AD14DF38A1D79087566E4B142ECB24EDE8D975B8286EE',
  );
});

test('final design closure: service worker fail-closed cache policy', () => {
  const sw = readFileSync(resolve(root, 'public/sw.js'), 'utf8');
  assert.match(sw, /\/api\//);
  assert.match(sw, /admin/);
  assert.match(sw, /messages/);
});

test('final design closure: InnerPageBanner uses Rifad-design unified banner artwork', () => {
  const banner = readFileSync(resolve(root, 'src/components/InnerPageBanner.tsx'), 'utf8');
  assert.ok(
    banner.includes('/assets/aistudio/image_9abd823a.png'),
    'approved design uses unified panoramic banner asset',
  );
  assert.ok(banner.includes('UNIFIED_BANNER_HEIGHT_CLASS'));
  assert.ok(banner.includes('UNIFIED_BANNER_LIGHT_BG'));
  assert.equal(
    banner.includes('357.14%'),
    false,
    'banner must not crop via legacy inline sprite offsets',
  );
});

test('Rifad-design parity: IntlPhoneField ISO country trigger', () => {
  const phone = readFileSync(resolve(root, 'src/components/IntlPhoneField.tsx'), 'utf8');
  assert.match(phone, /font-mono[\s\S]*selected\.code/s);
  assert.match(phone, /data-testid="intl-phone-field"/);
  assert.match(phone, /rifad-intl-phone/);
});

test('final design a11y shell: account center avoids nested main landmark', () => {
  const layout = readFileSync(
    resolve(root, 'src/components/accountCenter/layout/AccountLayout.tsx'),
    'utf8',
  );
  assert.equal(layout.includes('<main'), false);
  const newsletter = readFileSync(resolve(root, 'src/components/NewsletterTokenView.tsx'), 'utf8');
  assert.equal(newsletter.includes('<main'), false);
});

test('final design a11y shell: bootstrap loading uses main + h1', () => {
  const app = readFileSync(resolve(root, 'src/App.tsx'), 'utf8');
  assert.match(app, /if \(loading\)[\s\S]*<main[\s\S]*<h1/);
});

test('final design a11y shell: dev server leaves /src/assets/images to Vite', () => {
  const server = readFileSync(resolve(root, 'server.ts'), 'utf8');
  assert.match(server, /if \(config\.isProd\)[\s\S]*\/src\/assets\/images/);
});