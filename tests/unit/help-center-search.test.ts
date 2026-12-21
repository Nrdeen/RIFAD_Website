import assert from 'node:assert/strict';
import test from 'node:test';
import {
  articlesForCategory,
  defaultHelpCenter,
  searchHelpCenter,
  helpArticleBySlug,
  supplementEmptyHelpCategoryArticles,
} from '../../src/lib/cms/help-center';
import { parseUrlToRoute, routeToUrl, createRoute } from '../../src/lib/router';
import { filterPublishedForPublic } from '../../src/lib/cms/runtime';
import { createDefaultCmsDocs } from '../../src/lib/cms/defaults';

test('help center search finds commission article in AR and EN', () => {
  const doc = defaultHelpCenter();
  const arHits = searchHelpCenter(doc, 'عمولة البيع');
  assert.ok(arHits.some((h) => h.slug === 'commission-after-sale'));
  const enHits = searchHelpCenter(doc, 'sales commission');
  assert.ok(enHits.some((h) => h.slug === 'commission-after-sale'));
});

test('draft articles are removed from public CMS payload', () => {
  const docs = createDefaultCmsDocs();
  const draft = { ...docs.helpCenter.articles[0], status: 'draft' as const };
  docs.helpCenter.articles[0] = draft;
  const { docs: pub } = filterPublishedForPublic(docs, Date.now());
  assert.equal(pub.helpCenter.articles.some((a) => a.id === draft.id), false);
});

test('help article routes round-trip', () => {
  const route = parseUrlToRoute('/help/a/welcome-to-rifad', '');
  assert.equal(route.page, 'help');
  assert.equal(route.helpArticleSlug, 'welcome-to-rifad');
  assert.equal(routeToUrl(route), '/help/a/welcome-to-rifad');
  const cat = parseUrlToRoute('/help/c/listings', '');
  assert.equal(cat.helpCategorySlug, 'listings');
});

test('default help center has expected inventory', () => {
  const doc = defaultHelpCenter();
  assert.equal(doc.categories.length, 11);
  assert.ok(doc.articles.length >= 20);
  assert.ok(helpArticleBySlug(doc, 'publish-a-listing'));
  assert.ok(articlesForCategory(doc, 'hc_cat_account').length >= 2);
});

test('supplementEmptyHelpCategoryArticles fills only empty categories without re-adding deleted ids', () => {
  const def = defaultHelpCenter();
  const stripped = {
    ...def,
    articles: def.articles.filter((a) => a.categoryId !== 'hc_cat_account'),
  };
  assert.equal(articlesForCategory(stripped, 'hc_cat_account').length, 0);
  const merged = supplementEmptyHelpCategoryArticles(stripped.articles, def.articles, def.categories);
  assert.ok(articlesForCategory({ ...stripped, articles: merged }, 'hc_cat_account').length >= 1);
  const withDeletedSlot = merged.filter((a) => a.id === 'hc_art_account_security');
  const noDup = supplementEmptyHelpCategoryArticles(merged, def.articles, def.categories);
  assert.equal(noDup.filter((a) => a.id === 'hc_art_account_security').length, 1);
  assert.equal(withDeletedSlot.length, 1);
});

test('supplementEmptyHelpCategoryArticles does not run when category still has archived or draft rows', () => {
  const def = defaultHelpCenter();
  const archivedOnly = def.articles.filter((a) => a.categoryId !== 'hc_cat_account');
  archivedOnly.push({
    ...def.articles.find((a) => a.id === 'hc_art_account_security')!,
    status: 'archived',
  });
  const merged = supplementEmptyHelpCategoryArticles(archivedOnly, def.articles, def.categories);
  assert.equal(
    merged.filter((a) => a.categoryId === 'hc_cat_account' && a.status === 'published').length,
    0
  );
  assert.equal(merged.filter((a) => a.id === 'hc_art_account_security').length, 1);
});