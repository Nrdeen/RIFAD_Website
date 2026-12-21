import assert from 'node:assert/strict';
import test from 'node:test';
import { CMS_SUBPAGES } from '../../src/components/admin/cms/cmsEditorSchemas';
import { defaultHelpCenter } from '../../src/lib/cms/help-center';
import { sanitizeCmsDoc } from '../../src/lib/cms/validate';

test('help-center CMS subpage exposes full article editor fields', () => {
  const def = CMS_SUBPAGES.find((p) => p.id === 'help-center');
  assert.ok(def?.fields?.length);
  const articleList = def!.fields!.find((f) => 'key' in f && f.key === 'articles' && f.kind === 'list');
  assert.ok(articleList && articleList.kind === 'list');
  const keys = new Set(articleList.item.map((f) => ('key' in f ? f.key : f.kind)));
  assert.equal(keys.has('steps') || articleList.item.some((x) => x.kind === 'list' && 'key' in x && x.key === 'steps'), true);
  assert.ok(articleList.item.some((x) => x.kind === 'group' && x.key === 'featureCta'));
});

test('help article with sections and steps survives sanitizer round-trip', () => {
  const doc = defaultHelpCenter();
  const article = { ...doc.articles[0], status: 'draft' as const };
  doc.articles = [article, ...doc.articles.slice(1)];
  const result = sanitizeCmsDoc('helpCenter', doc);
  assert.equal(result.ok, true, JSON.stringify(result.issues.slice(0, 3)));
  const out = result.value as typeof doc;
  assert.ok(out.articles[0].sections[0]?.paragraphs.ar.length);
  assert.ok(out.articles[0].steps.length >= 0);
});