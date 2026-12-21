import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { createDefaultDoc } from '../../src/lib/cms/defaults';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';
import {
  addSyntheticStaffAdmin,
  call,
  login,
  makePng,
  makePngHeaderOnly,
  makeWebpHeader,
  SYNTH_ADMIN,
  SYNTH_BUYER,
  SYNTH_SELLER,
  uploadImage,
  type Session,
} from '../helpers/cmsTestKit';

const ANALYST = { id: 'usr_synth_cms_analyst', phone: '0593100111', password: 'Synth-Analyst-Pass12', staffRole: 'read_only_analyst' };
const EDITOR = { id: 'usr_synth_cms_editor', phone: '0593100122', password: 'Synth-Editor-Pass12', staffRole: 'content_catalog' };
const GENERAL = { id: 'usr_synth_cms_general', phone: '0593100133', password: 'Synth-General-Pass12', staffRole: 'general_admin' };

describe('RIPP-31 CMS API (JSON isolated, synthetic data)', () => {
  let h: Awaited<ReturnType<typeof startIsolatedMirbah>>;
  let owner: Session;
  let analyst: Session;
  let editor: Session;
  let general: Session;
  let buyer: Session;
  const base = () => h.baseUrl;

  const getDoc = async (key: string, s: Session = owner) => {
    const r = await call(base(), s, 'GET', `/api/v1/admin/cms/documents/${key}`);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    return r.json as { meta: any; draft: any; published: any; defaults: any };
  };
  const saveDraft = (key: string, draft: unknown, baseRevision: number, s: Session = owner) =>
    call(base(), s, 'PUT', `/api/v1/admin/cms/documents/${key}/draft`, { draft, baseRevision });
  const publish = (key: string, expectedDraftRevision: number, s: Session = owner) =>
    call(base(), s, 'POST', `/api/v1/admin/cms/documents/${key}/publish`, { expectedDraftRevision, confirm: true, note: 'test' });
  const publicConfig = async () => {
    const r = await call(base(), null, 'GET', '/api/v1/cms/public');
    assert.equal(r.status, 200);
    return r.json.config;
  };

  before(async () => {
    h = await startIsolatedMirbah({
      serveFrontend: false,
      env: { APP_URL: '' },
      afterDataDirReady: async (dataDir) => {
        await addSyntheticStaffAdmin(dataDir, ANALYST);
        await addSyntheticStaffAdmin(dataDir, EDITOR);
        await addSyntheticStaffAdmin(dataDir, GENERAL);
      },
    });
    owner = await login(base(), SYNTH_ADMIN);
    analyst = await login(base(), ANALYST);
    editor = await login(base(), EDITOR);
    general = await login(base(), GENERAL);
    buyer = await login(base(), SYNTH_BUYER);
  });

  after(async () => {
    await h.close();
  });

  test('S20: public config and bootstrap equal the approved defaults before any CMS edit', async () => {
    const cfg = await publicConfig();
    assert.deepEqual(cfg.docs.announcements, createDefaultDoc('announcements'));
    assert.deepEqual(cfg.docs.homeHero, createDefaultDoc('homeHero'));
    assert.deepEqual(cfg.docs.navigation, createDefaultDoc('navigation'));
    assert.deepEqual(cfg.docs.branding, createDefaultDoc('branding'));
    assert.equal(cfg.preview, false);
    const boot = await call(base(), null, 'GET', '/api/v1/bootstrap');
    assert.equal(boot.status, 200);
    assert.equal(boot.json.cms.version, cfg.version);
    assert.equal(boot.json.siteCustomization.brand.contactPhone, '920000000');
    assert.equal(boot.json.siteCustomization.announcementBar.headlineAr, 'ابدأ تجارتك مع رِفاد بدون عمولة!');
  });

  test('public config supports conditional requests (ETag/304) and is not stored by caches', async () => {
    const first = await call(base(), null, 'GET', '/api/v1/cms/public');
    const etag = first.headers.get('etag') || '';
    assert.match(etag, /^"cms-/);
    assert.equal(first.headers.get('cache-control'), 'no-cache');
    const second = await call(base(), null, 'GET', '/api/v1/cms/public', undefined, { 'If-None-Match': etag });
    assert.equal(second.status, 304);
  });

  test('S15/S17: guests, buyers and limited staff are rejected by the backend', async () => {
    assert.equal((await call(base(), null, 'GET', '/api/v1/admin/cms/documents')).status, 401);
    assert.equal((await call(base(), buyer, 'GET', '/api/v1/admin/cms/documents')).status, 403);
    assert.equal((await call(base(), buyer, 'GET', '/api/v1/admin/cms/preview')).status, 403);
    assert.equal((await call(base(), buyer, 'GET', '/api/v1/admin/cms/audit')).status, 403);
    const doc = await getDoc('announcements', analyst);
    const denied = await saveDraft('announcements', doc.draft, doc.meta.draftRevision, analyst);
    assert.equal(denied.status, 403);
    assert.equal(denied.json.required, 'cms:edit');
    const me = await call(base(), editor, 'GET', '/api/v1/admin/cms/me');
    assert.deepEqual(me.json.permissions.sort(), ['cms:edit', 'cms:media', 'cms:view']);
    const ownerMe = await call(base(), owner, 'GET', '/api/v1/admin/cms/me');
    assert.equal(ownerMe.json.permissions.length, 10);
  });

  test('S1: draft promo text stays private until published, then appears publicly', async () => {
    const doc = await getDoc('announcements');
    const draft = structuredClone(doc.draft);
    draft.items[0].headline = { ar: 'عرض الشتاء التجريبي من رِفاد', en: 'RIFAD synthetic winter offer' };
    const saved = await saveDraft('announcements', draft, doc.meta.draftRevision);
    assert.equal(saved.status, 200, JSON.stringify(saved.json));
    assert.equal(saved.json.meta.hasDraft, true);
    let cfg = await publicConfig();
    assert.equal(cfg.docs.announcements.items[0].headline.ar, 'ابدأ تجارتك مع رِفاد بدون عمولة!');
    const boot = await call(base(), null, 'GET', '/api/v1/bootstrap');
    assert.equal(JSON.stringify(boot.json).includes('عرض الشتاء التجريبي'), false, 'draft must never leak publicly');

    const preview = await call(base(), owner, 'GET', '/api/v1/admin/cms/preview');
    assert.equal(preview.status, 200);
    assert.equal(preview.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.match(preview.headers.get('cache-control') || '', /no-store/);
    assert.equal(preview.json.config.docs.announcements.items[0].headline.ar, 'عرض الشتاء التجريبي من رِفاد');

    // The owner holds cms:legal, so new promotional/financial copy may be published.
    const pub = await publish('announcements', saved.json.meta.draftRevision);
    assert.equal(pub.status, 200, JSON.stringify(pub.json));
    assert.equal(pub.json.version, 1);
    cfg = await publicConfig();
    assert.equal(cfg.docs.announcements.items[0].headline.ar, 'عرض الشتاء التجريبي من رِفاد');
    assert.equal(cfg.docs.announcements.items[0].headline.en, 'RIFAD synthetic winter offer');
  });

  test('concurrent edits: a stale base revision is rejected with 409 instead of overwriting', async () => {
    const doc = await getDoc('contact');
    const a = structuredClone(doc.draft);
    a.email = 'first-editor@example.invalid';
    assert.equal((await saveDraft('contact', a, doc.meta.draftRevision)).status, 200);
    const b = structuredClone(doc.draft);
    b.email = 'second-editor@example.invalid';
    const conflict = await saveDraft('contact', b, doc.meta.draftRevision, general);
    assert.equal(conflict.status, 409);
    assert.equal(conflict.json.code, 'cms_conflict');
    const latest = await getDoc('contact');
    assert.equal(latest.draft.email, 'first-editor@example.invalid');
    const stalePublish = await publish('contact', doc.meta.draftRevision);
    assert.equal(stalePublish.status, 409);
    await call(base(), owner, 'POST', '/api/v1/admin/cms/documents/contact/discard', { baseRevision: latest.meta.draftRevision });
  });

  test('S16: malicious HTML is stripped, unsafe URLs and unknown fields are rejected or ignored', async () => {
    const doc = await getDoc('announcements');
    const draft = structuredClone(doc.draft);
    draft.items[0].headline.ar = '<script>alert(1)</script>عرض <b>آمن</b>';
    draft.items[0].isAdminOverride = true;
    draft.injected = { role: 'super_admin' };
    const res = await saveDraft('announcements', draft, doc.meta.draftRevision);
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.equal(res.json.draft.items[0].headline.ar, 'alert(1)عرض آمن');
    assert.ok(res.json.warnings.some((w: any) => /HTML/.test(w.message)));
    assert.equal('isAdminOverride' in res.json.draft.items[0], false);
    assert.equal('injected' in res.json.draft, false);

    for (const bad of ['javascript:alert(1)', 'data:text/html,<b>x</b>', '//evil.example/phish', 'http://insecure.example', '/admin/users', '/api/v1/admin/cms/documents']) {
      const d2 = structuredClone(res.json.draft);
      d2.items[0].ctaTarget = bad;
      const r = await saveDraft('announcements', d2, res.json.meta.draftRevision);
      assert.equal(r.status, 422, `must reject ${bad}`);
      assert.equal(r.json.code, 'cms_validation');
    }
    const nav = await getDoc('navigation');
    const hideHome = structuredClone(nav.draft);
    hideHome.header[0].visible = false;
    hideHome.bottomNav.find((b: any) => b.key === 'account').visible = false;
    const navRes = await saveDraft('navigation', hideHome, nav.meta.draftRevision);
    assert.equal(navRes.status, 422, 'essential navigation cannot be hidden');
    const latest = await getDoc('announcements');
    await call(base(), owner, 'POST', '/api/v1/admin/cms/documents/announcements/discard', { baseRevision: latest.meta.draftRevision });
  });

  test('editor role can draft but cannot publish; branding requires its own permission', async () => {
    const doc = await getDoc('homeSections', editor);
    const draft = structuredClone(doc.draft);
    draft.sections[0].title = { ar: 'عنوان تجريبي من المحرر', en: 'Editor draft title' };
    const saved = await saveDraft('homeSections', draft, doc.meta.draftRevision, editor);
    assert.equal(saved.status, 200, JSON.stringify(saved.json));
    const denied = await publish('homeSections', saved.json.meta.draftRevision, editor);
    assert.equal(denied.status, 403);
    assert.equal(denied.json.required, 'cms:publish');
    const branding = await getDoc('branding', editor);
    const brandDenied = await saveDraft('branding', branding.draft, branding.meta.draftRevision, editor);
    assert.equal(brandDenied.status, 403);
    assert.equal(brandDenied.json.required, 'cms:branding');
    await call(base(), owner, 'POST', '/api/v1/admin/cms/documents/homeSections/discard', { baseRevision: saved.json.meta.draftRevision });
  });

  test('financial claims and legal pages need the legal/financial permission; legal versions are archived', async () => {
    const hero = await getDoc('homeHero', general);
    const draft = structuredClone(hero.draft);
    draft.slides[3].description.ar = 'عمولة 0% مدى الحياة لكل البائعين';
    const saved = await saveDraft('homeHero', draft, hero.meta.draftRevision, general);
    assert.equal(saved.status, 200);
    const blocked = await publish('homeHero', saved.json.meta.draftRevision, general);
    assert.equal(blocked.status, 403);
    assert.equal(blocked.json.code, 'financial_review_required');
    await call(base(), owner, 'POST', '/api/v1/admin/cms/documents/homeHero/discard', { baseRevision: saved.json.meta.draftRevision });

    const pages = await getDoc('pages', general);
    const legalEdit = structuredClone(pages.draft);
    legalEdit.terms.sections[0].points.ar.push('بند تجريبي جديد');
    const legalDenied = await saveDraft('pages', legalEdit, pages.meta.draftRevision, general);
    assert.equal(legalDenied.status, 403);
    assert.equal(legalDenied.json.code, 'cms_legal_required');

    const ownerPages = await getDoc('pages');
    const draft2 = structuredClone(ownerPages.draft);
    draft2.terms.sections[0].points.ar.push('بند تجريبي جديد');
    const s2 = await saveDraft('pages', draft2, ownerPages.meta.draftRevision);
    assert.equal(s2.status, 200, JSON.stringify(s2.json));
    const noBump = await publish('pages', s2.json.meta.draftRevision);
    assert.equal(noBump.status, 422);
    assert.equal(noBump.json.code, 'legal_version_required');
    const bumped = structuredClone(s2.json.draft);
    bumped.terms.legal.version = '1.1';
    bumped.terms.legal.effectiveDate = '2027-01-01';
    const s3 = await saveDraft('pages', bumped, s2.json.meta.draftRevision);
    assert.equal(s3.status, 200);
    const ok = await publish('pages', s3.json.meta.draftRevision);
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    const cfg = await publicConfig();
    assert.equal(cfg.docs.pages.terms.legal.version, '1.1');
    assert.equal(cfg.docs.pages.terms.legal.archive[0].version, '1.0');
    assert.ok(cfg.docs.pages.terms.sections[0].points.ar.includes('بند تجريبي جديد'));
  });

  test('S12: restoring an earlier published revision returns the public site to that state', async () => {
    const doc = await getDoc('footer');
    const v1 = structuredClone(doc.draft);
    v1.copyright.ar = '© نسخة تجريبية أولى';
    let s = await saveDraft('footer', v1, doc.meta.draftRevision);
    assert.equal((await publish('footer', s.json.meta.draftRevision)).status, 200);
    const d2 = await getDoc('footer');
    const v2 = structuredClone(d2.draft);
    v2.copyright.ar = '© نسخة تجريبية ثانية';
    s = await saveDraft('footer', v2, d2.meta.draftRevision);
    assert.equal((await publish('footer', s.json.meta.draftRevision)).status, 200);
    assert.equal((await publicConfig()).docs.footer.copyright.ar, '© نسخة تجريبية ثانية');

    const revs = await call(base(), owner, 'GET', '/api/v1/admin/cms/documents/footer/revisions');
    const first = revs.json.revisions.find((r: any) => r.version === 1);
    assert.ok(first);
    const cmp = await call(base(), owner, 'GET', `/api/v1/admin/cms/documents/footer/compare?left=${first.id}&right=published`);
    assert.ok(cmp.json.changes.some((c: any) => c.path === 'copyright.ar'));
    const noConfirm = await call(base(), owner, 'POST', `/api/v1/admin/cms/revisions/${first.id}/restore`, { mode: 'publish' });
    assert.equal(noConfirm.status, 400);
    const restored = await call(base(), owner, 'POST', `/api/v1/admin/cms/revisions/${first.id}/restore`, { mode: 'publish', confirm: true });
    assert.equal(restored.status, 200, JSON.stringify(restored.json));
    assert.equal(restored.json.version, 3);
    assert.equal((await publicConfig()).docs.footer.copyright.ar, '© نسخة تجريبية أولى');
    const editorRestore = await call(base(), editor, 'POST', `/api/v1/admin/cms/revisions/${first.id}/restore`, { mode: 'draft', confirm: true });
    assert.equal(editorRestore.status, 403, 'restore requires cms:restore');
  });

  test('S19/S16: media validation, publication protection and public access rules', async () => {
    const svg = await call(base(), owner, 'POST', '/api/v1/admin/cms/media?folder=banners', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), {
      'Content-Type': 'image/png',
    });
    assert.equal(svg.status, 415);
    const html = await call(base(), owner, 'POST', '/api/v1/admin/cms/media', Buffer.from('<html><body>x</body></html>'.padEnd(64, ' ')), {
      'Content-Type': 'image/png',
    });
    assert.equal(html.status, 415);
    const bomb = await uploadImage(base(), owner, makePngHeaderOnly(30000, 30000));
    assert.equal(bomb.status, 422);
    assert.equal(bomb.json.code, 'image_too_large');
    const buyerUpload = await uploadImage(base(), buyer, makePng(64, 32));
    assert.equal(buyerUpload.status, 403);

    const up = await uploadImage(base(), owner, makePng(1600, 800));
    assert.equal(up.status, 201, JSON.stringify(up.json));
    const media = up.json.media;
    assert.equal(media.width, 1600);
    assert.equal(media.height, 800);
    const dup = await uploadImage(base(), owner, makePng(1600, 800));
    assert.equal(dup.status, 200);
    assert.equal(dup.json.duplicate, true);
    assert.equal(dup.json.media.id, media.id);

    const variant = await call(base(), owner, 'POST', `/api/v1/admin/cms/media/${media.id}/variants?width=768`, makeWebpHeader(768, 384), {
      'Content-Type': 'image/webp',
    });
    assert.equal(variant.status, 200, JSON.stringify(variant.json));
    assert.equal(variant.json.media.variants.length, 1);
    const badVariant = await call(base(), owner, 'POST', `/api/v1/admin/cms/media/${media.id}/variants?width=1280`, makeWebpHeader(1280, 900), {
      'Content-Type': 'image/webp',
    });
    assert.equal(badVariant.status, 422);

    const anonBefore = await fetch(`${base()}/api/v1/cms/media/${media.id}/original`);
    assert.equal(anonBefore.status, 404, 'unpublished media is not public');
    const adminView = await fetch(`${base()}/api/v1/cms/media/${media.id}/original`, { headers: { Cookie: owner.cookie } });
    assert.equal(adminView.status, 200);
    assert.equal(adminView.headers.get('x-content-type-options'), 'nosniff');
    assert.match(adminView.headers.get('content-security-policy') || '', /sandbox/);

    const inner = await getDoc('innerBanners');
    const draft = structuredClone(inner.draft);
    draft.shared.images.mobile = `media:${media.id}`;
    const saved = await saveDraft('innerBanners', draft, inner.meta.draftRevision);
    assert.equal(saved.status, 200, JSON.stringify(saved.json));
    assert.equal((await publish('innerBanners', saved.json.meta.draftRevision)).status, 200);
    const cfg = await publicConfig();
    assert.ok(cfg.media[media.id], 'published media is exposed in the public payload');
    const anonAfter = await fetch(`${base()}${cfg.media[media.id].url}`);
    assert.equal(anonAfter.status, 200);
    assert.equal(anonAfter.headers.get('content-type'), 'image/png');
    assert.match(anonAfter.headers.get('cache-control') || '', /immutable/);

    const del = await call(base(), owner, 'DELETE', `/api/v1/admin/cms/media/${media.id}`);
    assert.equal(del.status, 409);
    assert.equal(del.json.code, 'cms_media_in_use');
    assert.ok(del.json.usage.some((u: any) => u.where === 'published'));
    assert.equal((await call(base(), editor, 'POST', `/api/v1/admin/cms/media/${media.id}/archive`)).status, 403);
    assert.equal((await call(base(), owner, 'POST', `/api/v1/admin/cms/media/${media.id}/archive`)).status, 200);

    const unused = await uploadImage(base(), owner, makePng(300, 300, [10, 20, 30]));
    assert.equal(unused.status, 201);
    const del2 = await call(base(), owner, 'DELETE', `/api/v1/admin/cms/media/${unused.json.media.id}`);
    assert.equal(del2.status, 200);
    const missingRef = structuredClone(saved.json.draft);
    missingRef.shared.images.tablet = `media:${unused.json.media.id}`;
    const cur = await getDoc('innerBanners');
    const refRes = await saveDraft('innerBanners', missingRef, cur.meta.draftRevision);
    assert.equal(refRes.status, 422);
    assert.equal(refRes.json.code, 'cms_media_missing');
  });

  test('S11: SEO metadata reaches crawler-visible HTML and noindex pages leave the sitemap', async () => {
    const seo = await getDoc('seo');
    const draft = structuredClone(seo.draft);
    draft.pages.about.title = { ar: 'عن رِفاد — عنوان SEO تجريبي', en: 'About RIFAD synthetic SEO' };
    draft.pages.about.description = { ar: 'وصف تجريبي لمحركات البحث', en: 'Synthetic SEO description' };
    draft.pages.rules.index = false;
    const saved = await saveDraft('seo', draft, seo.meta.draftRevision);
    assert.equal(saved.status, 200);
    assert.equal((await publish('seo', saved.json.meta.draftRevision)).status, 200);
    const crawler = await fetch(`${base()}/about`, { headers: { 'User-Agent': 'Googlebot/2.1' } });
    assert.equal(crawler.status, 200);
    const html = await crawler.text();
    assert.match(html, /<title>عن رِفاد — عنوان SEO تجريبي<\/title>/);
    assert.match(html, /وصف تجريبي لمحركات البحث/);
    const rules = await (await fetch(`${base()}/rules`, { headers: { 'User-Agent': 'Googlebot/2.1' } })).text();
    assert.match(rules, /noindex, nofollow/);
    const sitemap = await fetch(`${base()}/sitemap-static.xml`);
    assert.equal(sitemap.status, 200);
    const xml = await sitemap.text();
    assert.match(xml, /<loc>[^<]*\/about<\/loc>/);
    assert.doesNotMatch(xml, /<loc>[^<]*\/rules<\/loc>/);
  });

  test('S18: CMS publications never change commission, payment or entitlement calculations', async () => {
    const seller = await login(base(), SYNTH_SELLER);
    const before = await call(base(), seller, 'GET', '/api/v1/commission/settings');
    assert.equal(before.status, 200);
    const offers = await getDoc('offerings');
    const draft = structuredClone(offers.draft);
    draft.plans.pro.coreFeatures.ar = ['عمولة 0% وإعلانات غير محدودة'];
    draft.plans.pro.highlightLabel.ar = 'مجاناً للأبد';
    const saved = await saveDraft('offerings', draft, offers.meta.draftRevision);
    assert.equal((await publish('offerings', saved.json.meta.draftRevision)).status, 200);
    const after = await call(base(), seller, 'GET', '/api/v1/commission/settings');
    assert.deepEqual(after.json, before.json);
    const boot = await call(base(), seller, 'GET', '/api/v1/bootstrap');
    assert.equal(boot.json.commissionSettings.commissionRatePercent, before.json.settings.commissionRatePercent);
    assert.equal(boot.json.cms.authoritative.commissionRatePercent, before.json.settings.commissionRatePercent);
  });

  test('audit log records identity, action and changed values; ordinary users cannot read it', async () => {
    const audit = await call(base(), owner, 'GET', '/api/v1/admin/cms/audit?limit=200');
    assert.equal(audit.status, 200);
    const actions = new Set(audit.json.items.map((e: any) => e.action));
    for (const a of ['draft.save', 'publish', 'restore.publish', 'media.upload', 'media.delete']) assert.ok(actions.has(a), a);
    const pub = audit.json.items.find((e: any) => e.action === 'publish');
    assert.equal(pub.actorId, 'usr_synth_admin');
    assert.ok(Array.isArray(pub.details.changes));
    assert.equal(JSON.stringify(audit.json).includes('passwordHash'), false);
    assert.equal((await call(base(), null, 'GET', '/api/v1/admin/cms/audit')).status, 401);
  });

  test('legacy design-studio write endpoints are retired in favour of the CMS workflow', async () => {
    const res = await call(base(), owner, 'PUT', '/api/v1/admin/site-customization', { theme: {} });
    assert.equal(res.status, 410);
    assert.equal(res.json.code, 'moved_to_cms');
    const legacyRead = await call(base(), null, 'GET', '/api/v1/site-customization');
    assert.equal(legacyRead.status, 200);
  });

  test('catalog: categories referenced by listings cannot be destructively deleted', async () => {
    const res = await call(base(), owner, 'DELETE', '/api/v1/admin/categories/sub_breeding');
    assert.equal(res.status, 409);
    assert.equal(res.json.code, 'category_in_use');
  });

  test('dynamic web manifest keeps maskable icons and is served fresh', async () => {
    const res = await fetch(`${base()}/site.webmanifest`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-cache');
    const manifest = (await res.json()) as { icons: Array<{ sizes: string; purpose?: string }> };
    assert.ok(manifest.icons.some((i) => i.sizes.includes('192')));
    assert.ok(manifest.icons.some((i) => (i.purpose || '').includes('maskable')));
  });
});
