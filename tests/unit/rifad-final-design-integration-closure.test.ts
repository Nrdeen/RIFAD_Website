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
    'D90A22B7D81BFF9D18AB964FC32AC9DCDA5CE6FCCD1FFB07962AEE5A5FED1013',
  );
});

test('final design closure: service worker fail-closed cache policy', () => {
  const sw = readFileSync(resolve(root, 'public/sw.js'), 'utf8');
  assert.match(sw, /\/api\//);
  assert.match(sw, /admin/);
  assert.match(sw, /messages/);
});

test('final design closure: InnerPageBanner uses full Tasmem4 light artwork', () => {
  const banner = readFileSync(resolve(root, 'src/components/InnerPageBanner.tsx'), 'utf8');
  assert.ok(banner.includes('/assets/aistudio/image_72b2c0c4.png'));
  assert.ok(banner.includes('bg-[#FAF6F0]'));
  assert.ok(banner.includes('object-cover object-left-bottom'));
  assert.equal(
    banner.includes('357.14%'),
    false,
    'light banner must not crop silhouettes via inline sprite offsets',
  );
});

test('final design closure: IntlPhoneField 016B ISO trigger', () => {
  const phone = readFileSync(resolve(root, 'src/components/IntlPhoneField.tsx'), 'utf8');
  assert.match(phone, /font-mono.*selected\.code/s);
  assert.match(phone, /mobile-sheet-enter|Country code/);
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