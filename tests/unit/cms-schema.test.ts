import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultCmsDocs, createDefaultDoc } from '../../src/lib/cms/defaults';
import { sanitizeCmsDoc, introducesNewFinancialClaims, collectMediaRefs } from '../../src/lib/cms/validate';
import { validateLinkTarget, resolveLink } from '../../src/lib/cms/links';
import { parseInlineMarkup, inlinesToMarkup, sanitizeBilingualBlocks } from '../../src/lib/cms/richtext';
import { contrastRatio } from '../../src/lib/cms/color';
import {
  applyPlaceholders,
  ensureCompleteCmsDocs,
  filterPublishedForPublic,
  pickStrict,
  pickText,
  placeholderContextFrom,
} from '../../src/lib/cms/runtime';
import { legacyToCmsDocs, cmsToLegacySiteCustomization } from '../../src/lib/cms/legacy';
import { createDefaultSiteCustomization } from '../../src/lib/site-customization';
import { diffDocs } from '../../src/lib/cms/diff';
import { isPublicTranslationKey } from '../../src/lib/cms/translation-keys';
import { resolveCmsSeo } from '../../src/lib/cms/seo';
import { pageCopyBuiltin } from '../../src/lib/cms/page-copy';
import { CMS_DOC_KEYS, type CmsDocs } from '../../src/lib/cms/types';
import { inspectCmsImage } from '../../server/cms/media';
import { cmsPreviewFrameHeaders } from '../../server/cms/routes';
import { getIn, issuesAt, pathToString, setIn } from '../../src/components/admin/cms/formPath';
import { buildSeoHeadFromRoute } from '../../src/lib/seo-head';
import { createRoute } from '../../src/lib/router';

const AUTH = {
  commissionRatePercent: 1,
  promoEnabled: true,
  promoFreeDays: 30,
  promoFreeListingsCount: 2,
  featuredWeeklyPriceSar: 35,
};

test('ensureCompleteCmsDocs fills missing document keys (e.g. showcases after API upgrade)', () => {
  const docs = createDefaultCmsDocs();
  const partial = { ...docs } as CmsDocs;
  delete (partial as Partial<CmsDocs>).showcases;
  const merged = ensureCompleteCmsDocs(partial);
  assert.ok(merged.showcases?.items?.length);
  assert.equal(merged.showcases.items.some((i) => i.slot === 'breeders.illustrativeDeal'), true);
});

test('ensureCompleteCmsDocs fills helpCenter document', () => {
  const docs = createDefaultCmsDocs();
  const partial = { ...docs } as CmsDocs;
  delete (partial as Partial<CmsDocs>).helpCenter;
  const merged = ensureCompleteCmsDocs(partial);
  assert.ok(merged.helpCenter.articles.length >= 20);
  assert.equal(merged.helpCenter.categories.length, 11);
});

test('every default CMS document passes its own sanitizer unchanged (approved design is the baseline)', () => {
  const docs = createDefaultCmsDocs();
  for (const key of CMS_DOC_KEYS) {
    const result = sanitizeCmsDoc(key, docs[key], key === 'catalog' ? { catalog: { categories: new Set(), breeds: new Set() } } : {});
    assert.equal(result.ok, true, `${key} defaults should validate: ${JSON.stringify(result.issues.slice(0, 3))}`);
    assert.deepEqual(result.value, docs[key], `${key} defaults should round-trip unchanged`);
  }
});

test('sanitizer strips HTML/script, drops unknown fields and rejects unsafe links', () => {
  const doc = createDefaultDoc('announcements');
  const item = {
    ...doc.items[0],
    headline: { ar: '<img src=x onerror=alert(1)>عرض', en: '<script>alert(1)</script>Offer' },
    ctaTarget: 'javascript:alert(1)',
    isAdmin: true,
  };
  const result = sanitizeCmsDoc('announcements', { items: [item], injected: 'x' });
  assert.equal(result.ok, false, 'javascript: target must be rejected');
  assert.ok(result.issues.some((i) => i.path === 'items[0].ctaTarget'));
  assert.ok(!JSON.stringify(result.value).includes('<script'), 'script tags never survive');
  assert.ok(!JSON.stringify(result.value).includes('onerror'), 'event handlers never survive');
  assert.equal((result.value as unknown as Record<string, unknown>).injected, undefined, 'unknown root fields dropped');
  assert.equal((result.value.items[0] as unknown as Record<string, unknown>).isAdmin, undefined, 'unknown item fields dropped');
});

test('link policy: registered internal routes, https externals and allow-listed actions only', () => {
  assert.equal(validateLinkTarget('/pricing').ok, true);
  assert.equal(validateLinkTarget('/listings?category=cat_sheep').ok, true);
  assert.equal(validateLinkTarget('/admin').ok, false);
  assert.equal(validateLinkTarget('/api/v1/admin/users').ok, false);
  assert.equal(validateLinkTarget('//evil.example').ok, false);
  assert.equal(validateLinkTarget('http://insecure.example').ok, false);
  assert.equal(validateLinkTarget('https://example.sa/page').ok, true);
  assert.equal(validateLinkTarget('https://example.sa', { allowExternal: false }).ok, false);
  assert.equal(validateLinkTarget('action:promo-offer', { allowActions: 'all' }).ok, true);
  assert.equal(validateLinkTarget('action:delete-everything', { allowActions: 'all' }).ok, false);
  assert.equal(validateLinkTarget('data:text/html,hi').ok, false);
  assert.deepEqual(resolveLink('javascript:alert(1)'), { kind: 'none' });
  const internal = resolveLink('/services#service-request');
  assert.equal(internal.kind, 'internal');
});

test('protected navigation, footer legal links and essential items cannot be removed', () => {
  const nav = createDefaultDoc('navigation');
  nav.header = nav.header.map((h) => (h.key === 'home' ? { ...h, visible: false } : h));
  nav.bottomNav = nav.bottomNav.map((b) => (b.key === 'account' ? { ...b, visible: false } : b));
  const navResult = sanitizeCmsDoc('navigation', nav);
  assert.equal(navResult.ok, false);
  assert.ok(navResult.issues.some((i) => i.path.startsWith('header[')));
  assert.ok(navResult.issues.some((i) => i.path.startsWith('bottomNav[')));

  const menuless = createDefaultDoc('navigation');
  menuless.megaMenus.about.tabs = menuless.megaMenus.about.tabs.map((t) => ({ ...t, visible: false }));
  assert.equal(sanitizeCmsDoc('navigation', menuless).ok, false, 'a mega menu keeps at least one visible group');

  const external = createDefaultDoc('navigation');
  external.megaMenus.listings.tabs[0].items[0].target = 'https://example.sa';
  assert.equal(sanitizeCmsDoc('navigation', external).ok, false, 'header menus are internal-only');

  const footer = createDefaultDoc('footer');
  footer.legalLinks = footer.legalLinks.filter((l) => l.id !== 'privacy');
  assert.equal(sanitizeCmsDoc('footer', footer).ok, false, 'privacy link is mandatory');
});

test('branding contrast rules block unreadable colors but allow approved ones', () => {
  assert.ok(contrastRatio('#4E3B29', '#FFFFFF') >= 4.5);
  const branding = createDefaultDoc('branding');
  branding.colors.primary = '#F5E9C8';
  const result = sanitizeCmsDoc('branding', branding);
  assert.equal(result.ok, false);
  assert.ok(result.issues.some((i) => i.path === 'colors.primary'));
  const ann = createDefaultDoc('announcements');
  ann.items[0] = { ...ann.items[0], tone: 'custom', backgroundColor: '#FFFFFF', textColor: '#F0F0F0' };
  assert.equal(sanitizeCmsDoc('announcements', ann).ok, false, 'custom announcement colors need 4.5:1');
});

test('rich text supports safe inline markup only and round-trips', () => {
  const runs = parseInlineMarkup('نص **عريض** و *مائل* و [رابط](/pricing) و [خارجي](https://example.sa)');
  assert.ok(runs.some((r) => r.b && r.t === 'عريض'));
  assert.ok(runs.some((r) => r.i && r.t === 'مائل'));
  assert.ok(runs.some((r) => r.href === '/pricing'));
  assert.equal(parseInlineMarkup(inlinesToMarkup(runs)).length, runs.length);
  const issues: Array<{ path: string; message: string }> = [];
  const blocks = sanitizeBilingualBlocks(
    { ar: [{ type: 'paragraph', text: [{ t: 'x', href: 'javascript:alert(1)' }] }, { type: 'iframe', src: 'x' }], en: [] },
    'body',
    issues as never
  );
  assert.equal(JSON.stringify(blocks).includes('javascript'), false);
  assert.equal(blocks.ar.length, 1, 'unknown block types are dropped');
});

test('image inspection reads real dimensions from headers and rejects spoofed files', () => {
  const png = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png, 0);
  png.writeUInt32BE(13, 8);
  png.write('IHDR', 12, 'ascii');
  png.writeUInt32BE(1200, 16);
  png.writeUInt32BE(630, 20);
  const info = inspectCmsImage(png);
  assert.equal(info.mime, 'image/png');
  assert.equal(info.width, 1200);
  assert.equal(info.height, 630);
  assert.throws(() => inspectCmsImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')));
  assert.throws(() => inspectCmsImage(Buffer.from('GIF89a................')));
});

test('scheduled windows filter public content and report the next refresh boundary', () => {
  const docs = createDefaultCmsDocs();
  const now = Date.parse('2026-12-20T10:00:00.000Z');
  docs.announcements.items = [
    { ...docs.announcements.items[0], id: 'past', endAt: '2026-12-19T00:00:00.000Z' },
    { ...docs.announcements.items[0], id: 'future', startAt: '2026-12-21T00:00:00.000Z' },
    { ...docs.announcements.items[0], id: 'live' },
  ];
  const { docs: live, nextRefreshAt } = filterPublishedForPublic(docs as CmsDocs, now);
  const ids = live.announcements.items.map((a) => a.id);
  assert.ok(ids.includes('live'));
  assert.ok(!ids.includes('past'));
  assert.ok(!ids.includes('future'));
  assert.equal(nextRefreshAt, '2026-12-21T00:00:00.000Z');
});

test('placeholders always render authoritative commission values', () => {
  const docs = createDefaultCmsDocs();
  const ctx = placeholderContextFrom({ docs, authoritative: { ...AUTH, commissionRatePercent: 1.5 } }, 'ar');
  assert.equal(applyPlaceholders('عمولة {{commission_rate}}% لمدة {{promo_days}} يوماً', ctx), 'عمولة 1.5% لمدة 30 يوماً');
  assert.equal(applyPlaceholders('{{unknown}}', ctx), '{{unknown}}');
  assert.equal(pickText({ ar: 'عربي', en: '' }, 'en'), 'عربي', 'English falls back to Arabic');
  assert.equal(pickStrict({ ar: 'عربي', en: '' }, 'en'), '', 'strict mode never falls back');
});

test('financial claims require review only when newly introduced', () => {
  const pages = createDefaultDoc('pages');
  assert.deepEqual(introducesNewFinancialClaims(pages, pages), []);
  const next = JSON.parse(JSON.stringify(pages));
  next.promoOffer.description.ar = 'إعفاء كامل من العمولة لمدة 90 يوماً';
  assert.ok(introducesNewFinancialClaims(next, pages).length > 0);
});

test('legacy site customization imports only owner changes and never invents content', () => {
  assert.deepEqual(legacyToCmsDocs(createDefaultSiteCustomization()), {});
  const legacy = createDefaultSiteCustomization();
  legacy.brand.contactEmail = 'owner@example.sa';
  const imported = legacyToCmsDocs(legacy);
  assert.deepEqual(Object.keys(imported), ['contact']);
  assert.equal(imported.contact?.email, 'owner@example.sa');
  const bridge = cmsToLegacySiteCustomization(createDefaultCmsDocs());
  assert.equal(bridge.brand.contactPhone, createDefaultSiteCustomization().brand.contactPhone);
});

test('diff reports changed fields with readable paths', () => {
  const before = createDefaultDoc('contact');
  const after = { ...before, email: 'new@example.sa' };
  const changes = diffDocs(before, after);
  assert.equal(changes.length, 1);
  assert.match(changes[0].path, /email/);
});

test('translation allowlist protects authentication, security and role strings', () => {
  assert.equal(isPublicTranslationKey('navHome'), true);
  assert.equal(isPublicTranslationKey('loginTitle'), false);
  assert.equal(isPublicTranslationKey('passwordLabel'), false);
  assert.equal(isPublicTranslationKey('__proto__'), false);
  const result = sanitizeCmsDoc('translations', { overrides: { passwordLabel: { ar: 'x', en: 'y' } } });
  assert.equal(result.ok, false);
});

test('media references are collected from nested documents', () => {
  const hero = createDefaultDoc('homeHero');
  hero.slides[0].images.mobile = 'media:cmsm_0123456789abcdef01234567';
  assert.deepEqual(collectMediaRefs(hero), ['cmsm_0123456789abcdef01234567']);
});

test('preview framing is relaxed only for GET preview pages, never for APIs', () => {
  const mw = cmsPreviewFrameHeaders();
  const run = (method: string, path: string, query: Record<string, string>) => {
    const headers: Record<string, string> = {
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'",
    };
    const res = {
      getHeader: (k: string) => headers[k],
      setHeader: (k: string, v: string) => {
        headers[k] = v;
      },
    };
    let nextCalled = false;
    mw({ method, path, query } as never, res as never, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
    return headers;
  };
  const preview = run('GET', '/', { cms_preview: '1' });
  assert.equal(preview['X-Frame-Options'], 'SAMEORIGIN');
  assert.match(preview['Content-Security-Policy'], /frame-ancestors 'self'/);
  assert.equal(preview['Cache-Control'], 'no-store');
  assert.equal(run('GET', '/', {})['X-Frame-Options'], 'DENY');
  assert.equal(run('GET', '/api/v1/cms/public', { cms_preview: '1' })['X-Frame-Options'], 'DENY');
  assert.equal(run('POST', '/', { cms_preview: '1' })['X-Frame-Options'], 'DENY');
});

test('SEO defaults reproduce the approved head output; owner settings override per page', () => {
  const docs = createDefaultCmsDocs();
  const route = createRoute({ page: 'pricing' });
  const plain = buildSeoHeadFromRoute(route, 'ar');
  const withCms = buildSeoHeadFromRoute(route, 'ar', null, { seo: docs.seo, resolveImage: () => undefined });
  assert.equal(withCms.title, plain.title);
  assert.equal(withCms.description, plain.description);
  assert.equal(withCms.robots, undefined);
  docs.seo.pages.pricing.title = { ar: 'باقات رِفاد', en: '' };
  docs.seo.pages.pricing.index = false;
  const custom = buildSeoHeadFromRoute(route, 'ar', null, { seo: docs.seo, resolveImage: () => undefined });
  assert.equal(custom.title, 'باقات رِفاد');
  assert.match(custom.robots || '', /noindex/);
  assert.equal(resolveCmsSeo('pricing', 'en', docs.seo).index, false);
});

test('additional page text accepts registered keys only and keeps approved built-ins', () => {
  const pages = createDefaultDoc('pages');
  const ok = sanitizeCmsDoc('pages', { ...pages, copy: { 'services.journey.title': { ar: 'عنوان جديد', en: 'New title' } } });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value.copy, { 'services.journey.title': { ar: 'عنوان جديد', en: 'New title' } });
  const bad = sanitizeCmsDoc('pages', { ...pages, copy: { 'admin.password.label': { ar: 'x', en: '' } } });
  assert.equal(bad.ok, false);
  assert.equal(pageCopyBuiltin('pricing.boost.cta').en, 'Order Boost');
  assert.equal(pageCopyBuiltin('how.pillars.title').ar, 'ركائز الموثوقية في السوق');
});

test('admin form paths match server issue paths and update immutably', () => {
  assert.equal(pathToString(['items', 0, 'headline', 'ar']), 'items[0].headline.ar');
  const root = { items: [{ headline: { ar: 'a', en: '' } }] };
  const next = setIn(root, ['items', 0, 'headline', 'ar'], 'b');
  assert.equal(getIn(next, ['items', 0, 'headline', 'ar']), 'b');
  assert.equal(root.items[0].headline.ar, 'a', 'original is untouched');
  const issues = [
    { path: 'items[0].headline', message: 'x', severity: 'error' as const },
    { path: 'items[10].headline', message: 'y', severity: 'error' as const },
  ];
  assert.equal(issuesAt(issues, ['items', 0]).length, 1);
  assert.equal(issuesAt(issues, ['items', 1]).length, 0);
});
