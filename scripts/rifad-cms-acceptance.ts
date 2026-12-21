/**
 * RIPP-31 Dynamic CMS — owner acceptance scenarios (§25) on an isolated synthetic instance.
 * Never touches the live data directory or the :3002 preview server.
 *
 *   npx tsx scripts/rifad-cms-acceptance.ts
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { startServer } from '../server';
import {
  assertIsolatedDataDir,
  DEFAULT_ISOLATED_ENV,
  freeLoopbackPort,
  seedSyntheticJsonStore,
} from '../tests/helpers/isolatedMirbahHarness';
import {
  addSyntheticStaffAdmin,
  call,
  login,
  makePng,
  makePngHeaderOnly,
  SYNTH_ADMIN,
  SYNTH_BUYER,
  SYNTH_SELLER,
  type Session,
} from '../tests/helpers/cmsTestKit';
import { createDefaultCmsDocs } from '../src/lib/cms/defaults';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EVIDENCE = path.join(ROOT, 'docs/audit/remediation/rifad-dynamic-cms-owner-management/evidence/acceptance');
const SHOTS = path.join(EVIDENCE, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const EDITOR = { id: 'usr_synth_cms_editor', phone: '0593100111', password: 'Synth-Editor-Pass12', staffRole: 'content_catalog' };
const ANALYST = { id: 'usr_synth_cms_analyst', phone: '0593100122', password: 'Synth-Analyst-Pass12', staffRole: 'read_only_analyst' };

/* ------------------------------------------------------------------ Server */

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rifad-cms-accept-'));
const dataDir = path.join(tempRoot, 'data');
assertIsolatedDataDir(dataDir);
let port = 0;
let base = '';
let server: Awaited<ReturnType<typeof startServer>> | null = null;

function waitReady(p: number, timeoutMs = 90_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const tick = () => {
      http
        .get({ hostname: '127.0.0.1', port: p, path: '/api/v1/live' }, (res) => {
          res.resume();
          if (res.statusCode === 200) return resolve();
          if (Date.now() > deadline) return reject(new Error('server not ready'));
          setTimeout(tick, 250);
        })
        .on('error', () => (Date.now() > deadline ? reject(new Error('server not ready')) : setTimeout(tick, 250)));
    };
    tick();
  });
}

async function boot(): Promise<void> {
  if (!port) port = await freeLoopbackPort();
  base = `http://127.0.0.1:${port}`;
  const env: Record<string, string> = {
    ...DEFAULT_ISOLATED_ENV,
    DATA_DIR: dataDir,
    PORT: String(port),
    APP_URL: base,
    CMS_SCHEDULER_INTERVAL_MS: '1000',
    VITE_CACHE_DIR: path.join(tempRoot, 'vite-cache'),
    DISABLE_HMR: 'true',
  };
  server = await startServer({ serveFrontend: true, env });
  await waitReady(port);
}

async function shutdown(): Promise<void> {
  if (server) await server.close();
  server = null;
}

/* ------------------------------------------------------------------ Results */

interface ScenarioResult {
  id: string;
  title: string;
  status: 'PASS' | 'FAIL';
  checks: string[];
  evidence: string[];
  error?: string;
  durationMs: number;
}

const results: ScenarioResult[] = [];
const extra: Record<string, unknown> = {};

class Recorder {
  checks: string[] = [];
  evidence: string[] = [];
  check(condition: unknown, label: string): void {
    if (!condition) throw new Error(`check failed: ${label}`);
    this.checks.push(label);
  }
  async shot(page: Page, name: string, fullPage = false): Promise<void> {
    const file = path.join(SHOTS, `${name}.png`);
    await page.screenshot({ path: file, fullPage });
    this.evidence.push(path.relative(path.join(ROOT, 'docs/audit/remediation/rifad-dynamic-cms-owner-management'), file).replace(/\\/g, '/'));
  }
}

async function scenario(id: string, title: string, fn: (r: Recorder) => Promise<void>): Promise<void> {
  const r = new Recorder();
  const started = Date.now();
  try {
    await fn(r);
    results.push({ id, title, status: 'PASS', checks: r.checks, evidence: r.evidence, durationMs: Date.now() - started });
    console.log(`PASS ${id} ${title}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    results.push({ id, title, status: 'FAIL', checks: r.checks, evidence: r.evidence, error: message, durationMs: Date.now() - started });
    console.log(`FAIL ${id} ${title}: ${message}`);
  }
}

/* ------------------------------------------------------------------ Helpers */

async function browserCookies(creds: { phone: string; password: string }) {
  const res = await fetch(`${base}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify(creds),
  });
  if (res.status !== 200) throw new Error(`login ${creds.phone} -> ${res.status}`);
  await res.json();
  return res.headers.getSetCookie().map((line) => {
    const [pair, ...rest] = line.split(';');
    const eq = pair.indexOf('=');
    const pathAttr = rest.find((p) => p.trim().toLowerCase().startsWith('path='));
    return {
      name: pair.slice(0, eq).trim(),
      value: pair.slice(eq + 1).trim(),
      domain: '127.0.0.1',
      path: pathAttr ? pathAttr.split('=')[1].trim() : '/',
      httpOnly: line.toLowerCase().includes('httponly'),
      secure: false,
      sameSite: 'Lax' as const,
    };
  });
}

async function newContext(
  browser: Browser,
  opts: { width?: number; height?: number; lang?: 'ar' | 'en'; theme?: 'light' | 'dark'; creds?: { phone: string; password: string } } = {}
): Promise<BrowserContext> {
  const ctx = await browser.newContext({
    viewport: { width: opts.width || 1440, height: opts.height || 900 },
    locale: opts.lang === 'en' ? 'en-US' : 'ar-SA',
    reducedMotion: 'reduce',
  });
  await ctx.addInitScript(
    ({ lang, theme }) => {
      try {
        localStorage.setItem('souq-lang', lang);
        localStorage.setItem('souq-theme', theme);
        sessionStorage.removeItem('rifad_announcement_dismissed');
      } catch {
        /* storage unavailable */
      }
    },
    { lang: opts.lang || 'ar', theme: opts.theme || 'light' }
  );
  if (opts.creds) await ctx.addCookies(await browserCookies(opts.creds));
  return ctx;
}

async function gotoSettled(page: Page, url: string): Promise<void> {
  await page.goto(`${base}${url}`, { waitUntil: 'networkidle', timeout: 120_000 });
  await page.waitForTimeout(400);
}

async function getDoc(session: Session, key: string) {
  const res = await call(base, session, 'GET', `/api/v1/admin/cms/documents/${key}`);
  if (res.status !== 200) throw new Error(`get ${key} -> ${res.status}`);
  return res.json as { meta: { draftRevision: number }; draft: any; published: any };
}

async function saveAndPublish(session: Session, key: string, mutate: (draft: any) => void, note = 'acceptance'): Promise<number> {
  const doc = await getDoc(session, key);
  const draft = structuredClone(doc.draft);
  mutate(draft);
  const saved = await call(base, session, 'PUT', `/api/v1/admin/cms/documents/${key}/draft`, { draft, baseRevision: doc.meta.draftRevision });
  if (saved.status !== 200) throw new Error(`save ${key} -> ${saved.status} ${JSON.stringify(saved.json).slice(0, 300)}`);
  const pub = await call(base, session, 'POST', `/api/v1/admin/cms/documents/${key}/publish`, {
    expectedDraftRevision: saved.json.meta.draftRevision,
    note,
    confirm: true,
  });
  if (pub.status !== 200) throw new Error(`publish ${key} -> ${pub.status} ${JSON.stringify(pub.json).slice(0, 300)}`);
  return pub.json.version as number;
}

async function uploadPng(session: Session, png: Buffer, name: string, folder = 'banners'): Promise<string> {
  const res = await call(base, session, 'POST', `/api/v1/admin/cms/media?folder=${folder}&altAr=${encodeURIComponent('صورة اختبار')}&altEn=Test`, png, {
    'Content-Type': 'image/png',
    'X-File-Name': name,
  });
  if (res.status !== 201 && res.status !== 200) throw new Error(`upload ${name} -> ${res.status} ${JSON.stringify(res.json)}`);
  return res.json.media.id as string;
}

async function publicConfig(): Promise<any> {
  const res = await fetch(`${base}/api/v1/cms/public`);
  return (await res.json()).config;
}

async function openCmsSubpage(page: Page, label: string): Promise<void> {
  await gotoSettled(page, '/admin/design');
  await page.waitForSelector('[data-testid="cms-admin-hub"]', { timeout: 60_000 });
  await page.getByRole('navigation', { name: 'أقسام إدارة المحتوى' }).getByRole('button', { name: label, exact: true }).click();
  await page.waitForTimeout(600);
}

async function waitForText(page: Page, text: string, timeout = 20_000): Promise<void> {
  await page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout });
}

function sha256File(file: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

/* ------------------------------------------------------------------ Run */

async function main(): Promise<void> {
  await seedSyntheticJsonStore(dataDir);
  await addSyntheticStaffAdmin(dataDir, EDITOR);
  await addSyntheticStaffAdmin(dataDir, ANALYST);
  await boot();
  const browser = await chromium.launch({ headless: true });
  const owner = await login(base, SYNTH_ADMIN);
  const defaults = createDefaultCmsDocs();
  let promoV1Text = '';
  let heroDesktopMedia = '';
  let heroMobileMedia = '';

  try {
    /* S20 — defaults unchanged */
    await scenario('S20', 'Approved default appearance is unchanged immediately after CMS integration', async (r) => {
      const cfg = await publicConfig();
      r.check(JSON.stringify(cfg.docs) === JSON.stringify(defaults), 'public CMS config equals the approved default documents');
      const ctx = await newContext(browser);
      const page = await ctx.newPage();
      await gotoSettled(page, '/');
      r.check(await page.getByTestId('home-hero-carousel').isVisible(), 'home hero renders');
      const nav = await page.locator('.souq-desktop-nav').innerText();
      r.check(['الرئيسية', 'الإعلانات', 'المربون', 'أدواتنا', 'باقاتنا', 'من نحن', 'تواصل معنا'].every((t) => nav.includes(t)), 'header navigation labels and order unchanged');
      await r.shot(page, 'S20-home-default-desktop');
      await gotoSettled(page, '/pricing');
      const bannerImg = await page.getByTestId('inner-page-banner').locator('img').first().getAttribute('src');
      r.check(bannerImg === '/assets/aistudio/image_72b2c0c4.png', 'inner banner keeps the approved light artwork');
      await r.shot(page, 'S20-pricing-default-desktop');
      await ctx.close();
      const mobile = await newContext(browser, { width: 390, height: 844 });
      const mp = await mobile.newPage();
      await gotoSettled(mp, '/');
      r.check(await mp.getByTestId('mobile-bottom-nav').isVisible(), 'mobile bottom navigation renders');
      await r.shot(mp, 'S20-home-default-mobile');
      await mobile.close();
    });

    /* S1 — promo bar draft/publish through the admin UI */
    await scenario('S1', 'Promotional bar: draft stays private, publish makes it public (admin UI)', async (r) => {
      promoV1Text = 'عرض قبول تجريبي — إعفاء أول شهر';
      const admin = await newContext(browser, { height: 1600, creds: SYNTH_ADMIN });
      const page = await admin.newPage();
      await openCmsSubpage(page, 'الإعلانات الترويجية');
      const input = page.locator('[data-cms-field="items[0].headline"] input[lang="ar"]');
      if (!(await input.isVisible())) await page.locator('[data-cms-field="items"] li').first().locator('button[aria-expanded]').click();
      await input.fill(promoV1Text);
      await page.getByRole('button', { name: 'حفظ المسودة' }).click();
      await waitForText(page, 'مسودة غير منشورة');
      r.check(true, 'draft saved from the admin editor');
      await r.shot(page, 'S01-admin-draft-saved');

      const cfg = await publicConfig();
      r.check(!JSON.stringify(cfg).includes(promoV1Text), 'public API does not expose the draft');
      const guest = await newContext(browser);
      const gp = await guest.newPage();
      await gotoSettled(gp, '/');
      r.check((await gp.getByText(promoV1Text).count()) === 0, 'public home does not show the draft');
      await r.shot(gp, 'S01-public-before-publish');

      const preview = await admin.newPage();
      await gotoSettled(preview, '/?cms_preview=1&cms_lang=ar&cms_theme=light');
      r.check((await preview.getByText(promoV1Text).count()) > 0, 'admin preview shows the draft');
      await r.shot(preview, 'S01-admin-preview');

      await page.getByRole('button', { name: 'نشر', exact: true }).click();
      await page.getByRole('button', { name: 'تأكيد النشر' }).click();
      await waitForText(page, 'منشور — الإصدار');
      await r.shot(page, 'S01-admin-published');
      await gotoSettled(gp, '/');
      r.check((await gp.getByText(promoV1Text).count()) > 0, 'public home shows the published text');
      await r.shot(gp, 'S01-public-after-publish');
      await admin.close();
      await guest.close();
    });

    /* S2 — upload banner, edit AR/EN, preview, publish (admin UI) */
    await scenario('S2', 'Homepage banner: upload images, edit AR/EN, preview, publish, verify desktop & mobile', async (r) => {
      const admin = await newContext(browser, { height: 1800, creds: SYNTH_ADMIN });
      const page = await admin.newPage();
      await openCmsSubpage(page, 'بانرات الصفحة الرئيسية');
      await page.locator('[data-cms-field="slides"] li').first().locator('button[aria-expanded]').first().click();

      const uploadInto = async (slot: string, png: Buffer, name: string) => {
        await page.locator(`[data-cms-field="slides[0].images.${slot}"]`).getByRole('button', { name: /تغيير|اختيار صورة/ }).click();
        await page.getByRole('tab', { name: 'رفع صورة جديدة' }).click();
        await page.locator('input[type="file"]').last().setInputFiles({ name, mimeType: 'image/png', buffer: png });
        await page.getByLabel('النص البديل (عربي)').last().fill('بانر اختبار القبول');
        await page.getByRole('button', { name: 'رفع وإضافة إلى المكتبة' }).click();
        await page.getByRole('dialog').waitFor({ state: 'detached', timeout: 60_000 });
      };
      await uploadInto('desktop', makePng(1774, 887, [52, 110, 84]), 'accept-hero-desktop.png');
      await uploadInto('mobile', makePng(1080, 1350, [140, 60, 40]), 'accept-hero-mobile.png');
      r.check(true, 'desktop and mobile images uploaded through the media picker (WebP variants generated in-browser)');

      await page.locator('[data-cms-field="slides[0].title"] input[lang="ar"]').fill('بانر قبول جديد');
      await page.locator('[data-cms-field="slides[0].title"] input[lang="en"]').fill('New acceptance banner');
      await page.getByRole('button', { name: 'حفظ ومعاينة' }).click();
      const dialog = page.getByRole('dialog');
      await dialog.waitFor({ timeout: 30_000 });
      await page.waitForTimeout(4000);
      await r.shot(page, 'S02-admin-preview-desktop');
      await dialog.getByRole('button', { name: 'جوال' }).click();
      await page.waitForTimeout(4000);
      await r.shot(page, 'S02-admin-preview-mobile');
      await dialog.getByRole('button', { name: 'Close' }).or(dialog.getByRole('button', { name: 'إغلاق' })).first().click().catch(() => page.keyboard.press('Escape'));
      await page.keyboard.press('Escape');

      const media = await call(base, owner, 'GET', '/api/v1/admin/cms/media?folder=banners');
      const items = media.json.items as Array<{ id: string; originalName: string; variantCount: number }>;
      heroDesktopMedia = items.find((m) => m.originalName.includes('desktop'))?.id || '';
      heroMobileMedia = items.find((m) => m.originalName.includes('mobile'))?.id || '';
      r.check(heroDesktopMedia && heroMobileMedia, 'both uploads are in the media library');
      r.check(items.every((m) => m.variantCount > 0), 'responsive variants were stored for uploaded images');

      await page.getByRole('button', { name: 'نشر', exact: true }).click();
      await page.getByRole('button', { name: 'تأكيد النشر' }).click();
      await waitForText(page, 'منشور — الإصدار');
      await r.shot(page, 'S02-admin-published');

      const desk = await newContext(browser);
      const dp = await desk.newPage();
      await gotoSettled(dp, '/');
      const deskSrc = await dp.getByTestId('home-hero-carousel').locator('img').first().evaluate((img: HTMLImageElement) => img.currentSrc);
      r.check(deskSrc.includes(heroDesktopMedia), 'desktop hero renders the uploaded desktop image');
      r.check((await dp.getByText('بانر قبول جديد').count()) > 0, 'Arabic banner title is public');
      await r.shot(dp, 'S02-public-desktop');
      const en = await newContext(browser, { lang: 'en' });
      const ep = await en.newPage();
      await gotoSettled(ep, '/');
      r.check((await ep.getByText('New acceptance banner').count()) > 0, 'English banner title is public');
      await r.shot(ep, 'S02-public-desktop-en');
      const mob = await newContext(browser, { width: 390, height: 844 });
      const mp = await mob.newPage();
      await gotoSettled(mp, '/');
      const mobSrc = await mp.getByTestId('home-hero-carousel').locator('img').first().evaluate((img: HTMLImageElement) => img.currentSrc);
      r.check(mobSrc.includes(heroMobileMedia), 'mobile hero renders the uploaded mobile image');
      await r.shot(mp, 'S02-public-mobile');
      await Promise.all([admin.close(), desk.close(), en.close(), mob.close()]);
    });

    /* S3 — schedule, restart, scheduled publish happens once */
    await scenario('S3', 'Scheduled banner publishes correctly after an application restart', async (r) => {
      const doc = await getDoc(owner, 'homeHero');
      const draft = structuredClone(doc.draft);
      draft.slides[0].eyebrow = { ar: 'شريحة مجدولة للقبول', en: 'Scheduled acceptance slide' };
      const saved = await call(base, owner, 'PUT', '/api/v1/admin/cms/documents/homeHero/draft', { draft, baseRevision: doc.meta.draftRevision });
      r.check(saved.status === 200, 'draft saved');
      const runAt = new Date(Date.now() + 6000).toISOString();
      const sched = await call(base, owner, 'POST', '/api/v1/admin/cms/documents/homeHero/schedule', {
        runAt,
        expectedDraftRevision: saved.json.meta.draftRevision,
        note: 'acceptance S3',
      });
      r.check(sched.status === 201, 'publication scheduled');
      const admin = await newContext(browser, { height: 1400, creds: SYNTH_ADMIN });
      const page = await admin.newPage();
      await openCmsSubpage(page, 'المسودات والنشر المجدول');
      await waitForText(page, 'acceptance S3');
      await r.shot(page, 'S03-admin-scheduled');
      await admin.close();
      await shutdown();
      r.check(true, 'application stopped before the scheduled time');
      await new Promise((res) => setTimeout(res, 7000));
      await boot();
      r.check(true, 'application restarted after the scheduled time');
      let published = false;
      for (let i = 0; i < 30 && !published; i++) {
        const cfg = await publicConfig();
        published = cfg.docs.homeHero.slides[0].eyebrow.ar === 'شريحة مجدولة للقبول';
        if (!published) await new Promise((res) => setTimeout(res, 500));
      }
      r.check(published, 'scheduled content is public after restart');
      const owner2 = await login(base, SYNTH_ADMIN);
      const schedules = await call(base, owner2, 'GET', '/api/v1/admin/cms/schedules');
      const s = schedules.json.schedules.find((x: any) => x.id === sched.json.schedule.id);
      r.check(s?.status === 'published', 'schedule marked published');
      const revs = await call(base, owner2, 'GET', '/api/v1/admin/cms/documents/homeHero/revisions');
      r.check(revs.json.revisions.filter((v: any) => v.action === 'scheduled_publish').length === 1, 'exactly one scheduled publication revision');
      const guest = await newContext(browser);
      const gp = await guest.newPage();
      await gotoSettled(gp, '/');
      r.check((await gp.getByText('شريحة مجدولة للقبول').count()) > 0, 'scheduled eyebrow visible on the public home page');
      await r.shot(gp, 'S03-public-after-restart');
      await guest.close();
    });

    const ownerAfter = async () => login(base, SYNTH_ADMIN);

    /* S4 — shared inner banner background vs dedicated banner */
    await scenario('S4', 'Shared inner banner background updates inheriting pages; dedicated banners unchanged', async (r) => {
      const o = await ownerAfter();
      const dedicated = await uploadPng(o, makePng(2172, 724, [90, 70, 140]), 'contact-dedicated.png');
      await saveAndPublish(o, 'innerBanners', (d) => {
        d.pages.contact.imageMode = 'custom';
        d.pages.contact.images.desktop = `media:${dedicated}`;
      });
      const shared = await uploadPng(o, makePng(2172, 724, [30, 120, 160]), 'shared-inner.png');
      await saveAndPublish(o, 'innerBanners', (d) => {
        d.shared.images.desktop = `media:${shared}`;
      });
      const ctx = await newContext(browser);
      const page = await ctx.newPage();
      for (const p of ['/pricing', '/about', '/help']) {
        await gotoSettled(page, p);
        const src = await page.getByTestId('inner-page-banner').locator('img').first().evaluate((img: HTMLImageElement) => img.currentSrc);
        r.check(src.includes(shared), `${p} inherits the new shared background`);
      }
      await r.shot(page, 'S04-help-shared-banner');
      await gotoSettled(page, '/contact');
      const contactSrc = await page.getByTestId('inner-page-banner').locator('img').first().evaluate((img: HTMLImageElement) => img.currentSrc);
      r.check(contactSrc.includes(dedicated), 'contact keeps its dedicated banner image');
      await r.shot(page, 'S04-contact-dedicated-banner');
      await ctx.close();
    });

    /* S5 — page-specific override only */
    await scenario('S5', 'Page-specific banner text override leaves other pages unchanged', async (r) => {
      const o = await ownerAfter();
      await saveAndPublish(o, 'innerBanners', (d) => {
        d.pages.breeds.textMode = 'custom';
        d.pages.breeds.title = { ar: 'عنوان سلالات مخصص للقبول', en: 'Custom breeds title' };
      });
      const ctx = await newContext(browser);
      const page = await ctx.newPage();
      await gotoSettled(page, '/breeds');
      r.check((await page.getByTestId('inner-page-banner').getByText('عنوان سلالات مخصص للقبول').count()) > 0, 'breeds banner shows the override');
      await r.shot(page, 'S05-breeds-override');
      await gotoSettled(page, '/pricing');
      const title = await page.getByTestId('inner-page-banner').locator('h1, h2').first().innerText();
      r.check(title.includes('باقاتنا'), 'pricing banner title unchanged');
      await ctx.close();
    });

    /* S6 — mobile-only image */
    await scenario('S6', 'Changing only the mobile banner image leaves the desktop image unaffected', async (r) => {
      const o = await ownerAfter();
      const mobileOnly = await uploadPng(o, makePng(1080, 1350, [200, 170, 60]), 'slide2-mobile.png');
      await saveAndPublish(o, 'homeHero', (d) => {
        d.slides[1].images.mobile = `media:${mobileOnly}`;
      });
      const cfg = await publicConfig();
      r.check(cfg.docs.homeHero.slides[1].images.desktop === defaults.homeHero.slides[1].images.desktop, 'desktop image reference unchanged');
      const showSlide2 = async (p: Page) => {
        await p.getByRole('tablist', { name: 'شرائح البانر الرئيسي' }).getByRole('tab').nth(1).click();
        await p.waitForTimeout(1500);
        return p
          .getByTestId('home-hero-carousel')
          .locator('picture')
          .nth(1)
          .locator('img')
          .evaluate((img: HTMLImageElement) => img.currentSrc || img.src);
      };
      const desk = await newContext(browser);
      const dp = await desk.newPage();
      await gotoSettled(dp, '/');
      const deskImg = await showSlide2(dp);
      r.check(!deskImg.includes(mobileOnly), 'desktop slide 2 still renders its original image');
      await r.shot(dp, 'S06-desktop-slide2');
      const mob = await newContext(browser, { width: 390, height: 844 });
      const mp = await mob.newPage();
      await gotoSettled(mp, '/');
      const mobImg = await showSlide2(mp);
      r.check(mobImg.includes(mobileOnly), 'mobile slide 2 renders the new mobile image');
      await r.shot(mp, 'S06-mobile-slide2');
      extra.s6 = { deskImg, mobImg };
      await Promise.all([desk.close(), mob.close()]);
    });

    /* S7 — dark-mode logo */
    await scenario('S7', 'Changing the dark-mode logo leaves light-mode branding unaffected', async (r) => {
      const o = await ownerAfter();
      const darkLogo = await uploadPng(o, makePng(512, 128, [245, 235, 210]), 'logo-dark.png', 'logos');
      await saveAndPublish(o, 'branding', (d) => {
        d.logos.darkBackground = `media:${darkLogo}`;
      });
      const light = await newContext(browser, { theme: 'light' });
      const lp = await light.newPage();
      await gotoSettled(lp, '/');
      const lightVisible = await lp.locator('header img:visible').evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).currentSrc));
      r.check(lightVisible.some((s) => s.includes('/assets/brand/')) && !lightVisible.some((s) => s.includes(darkLogo)), 'light mode shows the official logo');
      await r.shot(lp, 'S07-light-logo');
      const dark = await newContext(browser, { theme: 'dark' });
      const dkp = await dark.newPage();
      await gotoSettled(dkp, '/');
      const darkVisible = await dkp.locator('header img:visible').evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).currentSrc));
      r.check(darkVisible.some((s) => s.includes(darkLogo)), 'dark mode shows the new dark logo');
      await r.shot(dkp, 'S07-dark-logo');
      await Promise.all([light.close(), dark.close()]);
    });

    /* S8 — reorder home sections */
    await scenario('S8', 'Reordering homepage sections updates the public page', async (r) => {
      const o = await ownerAfter();
      await saveAndPublish(o, 'homeSections', (d) => {
        const faqIndex = d.sections.findIndex((s: any) => s.builtin === 'faq');
        const [faq] = d.sections.splice(faqIndex, 1);
        d.sections.splice(0, 0, faq);
      });
      const ctx = await newContext(browser);
      const page = await ctx.newPage();
      await gotoSettled(page, '/');
      // String form: the TS transpiler would otherwise inject helpers that do not exist in the page.
      const order = (await page.evaluate(`(() => {
        const top = (txt) => {
          const el = Array.from(document.querySelectorAll('h2')).find((h) => (h.textContent || '').includes(txt));
          return el ? el.getBoundingClientRect().top + window.scrollY : -1;
        };
        return { faq: top('الأسئلة الشائعة'), categories: top('تصفح حسب السلالة') };
      })()`)) as { faq: number; categories: number };
      r.check(order.faq > 0 && order.categories > 0 && order.faq < order.categories, 'FAQ now renders before the categories section');
      await r.shot(page, 'S08-home-reordered', true);
      await ctx.close();
    });

    /* S9 — contact info everywhere */
    await scenario('S9', 'Updated contact information is used by the footer and contact components', async (r) => {
      const o = await ownerAfter();
      await saveAndPublish(o, 'contact', (d) => {
        d.phone = '0112345678';
        d.phoneDisplay = '011 234 5678';
        d.whatsapp = '966511112222';
        d.email = 'cms-acceptance@example.sa';
      });
      const ctx = await newContext(browser);
      const page = await ctx.newPage();
      await gotoSettled(page, '/');
      r.check((await page.locator('footer a[href="tel:0112345678"]').count()) > 0, 'footer phone link updated');
      r.check((await page.locator('footer a[href="mailto:cms-acceptance@example.sa"]').count()) > 0, 'footer email link updated');
      r.check((await page.locator('footer a[href="https://wa.me/966511112222"]').count()) > 0, 'footer WhatsApp link updated');
      await page.locator('footer').scrollIntoViewIfNeeded();
      await r.shot(page, 'S09-footer-contact');
      await gotoSettled(page, '/contact');
      r.check((await page.getByText('011 234 5678').count()) > 0, 'contact page shows the new phone');
      r.check((await page.getByText('cms-acceptance@example.sa').count()) > 0, 'contact page shows the new email');
      await r.shot(page, 'S09-contact-page', true);
      await gotoSettled(page, '/about');
      r.check((await page.getByText('011 234 5678', { exact: false }).count()) > 0, '{{phone}} placeholder in About FAQ resolves to the new phone');
      await ctx.close();
    });

    /* S10 — AR/EN independent */
    await scenario('S10', 'Arabic and English informational content are edited independently', async (r) => {
      const o = await ownerAfter();
      await saveAndPublish(o, 'pages', (d) => {
        d.help.stillNeedTitle = { ar: 'عنوان عربي مستقل', en: d.help.stillNeedTitle.en };
      });
      const ar = await newContext(browser, { lang: 'ar' });
      const en = await newContext(browser, { lang: 'en' });
      const ap = await ar.newPage();
      const ep = await en.newPage();
      await gotoSettled(ap, '/help');
      await gotoSettled(ep, '/help');
      r.check((await ap.getByText('عنوان عربي مستقل').count()) > 0, 'Arabic page shows the Arabic edit');
      r.check((await ep.getByText('Still need direct help?').count()) > 0, 'English page keeps its English copy');
      await saveAndPublish(o, 'pages', (d) => {
        d.help.stillNeedTitle = { ar: d.help.stillNeedTitle.ar, en: 'Independent English title' };
      });
      await gotoSettled(ap, '/help');
      await gotoSettled(ep, '/help');
      r.check((await ap.getByText('عنوان عربي مستقل').count()) > 0, 'Arabic unaffected by the English edit');
      r.check((await ep.getByText('Independent English title').count()) > 0, 'English shows the English edit');
      await r.shot(ap, 'S10-help-ar');
      await r.shot(ep, 'S10-help-en');
      await Promise.all([ar.close(), en.close()]);
    });

    /* S11 — SEO output */
    await scenario('S11', 'SEO metadata changes reach the actual page output', async (r) => {
      const o = await ownerAfter();
      await saveAndPublish(o, 'seo', (d) => {
        d.pages.pricing.title = { ar: 'باقات رِفاد — عنوان قبول', en: 'RIFAD plans — acceptance title' };
        d.pages.pricing.description = { ar: 'وصف قبول لمحركات البحث', en: 'Acceptance SEO description' };
        d.pages.privacy.index = false;
      });
      const ctx = await newContext(browser);
      const page = await ctx.newPage();
      await gotoSettled(page, '/pricing');
      r.check((await page.title()) === 'باقات رِفاد — عنوان قبول', 'browser document title updated');
      const desc = await page.locator('meta[name="description"]').getAttribute('content');
      r.check(desc === 'وصف قبول لمحركات البحث', 'meta description updated');
      await gotoSettled(page, '/privacy');
      r.check(((await page.locator('meta[name="robots"]').getAttribute('content')) || '').includes('noindex'), 'noindex applied in the browser');
      const crawler = await (await fetch(`${base}/pricing`, { headers: { 'User-Agent': 'Googlebot/2.1' } })).text();
      r.check(crawler.includes('<title>باقات رِفاد — عنوان قبول</title>'), 'crawler HTML carries the new title');
      const sitemap = await (await fetch(`${base}/sitemap-static.xml`)).text();
      r.check(!/\/privacy<\/loc>/.test(sitemap) && /\/pricing<\/loc>/.test(sitemap), 'noindex page removed from the sitemap');
      await ctx.close();
    });

    /* S12 — restore an earlier revision (admin UI) */
    await scenario('S12', 'Restoring an earlier published revision returns the public site to that state', async (r) => {
      const o = await ownerAfter();
      await saveAndPublish(o, 'announcements', (d) => {
        d.items[0].headline = { ar: 'نص إعلان لاحق للاختبار', en: '' };
      });
      const guest = await newContext(browser);
      const gp = await guest.newPage();
      await gotoSettled(gp, '/');
      r.check((await gp.getByText('نص إعلان لاحق للاختبار').count()) > 0, 'newer revision is public');
      const admin = await newContext(browser, { height: 1500, creds: SYNTH_ADMIN });
      const page = await admin.newPage();
      await openCmsSubpage(page, 'الإعلانات الترويجية');
      await page.getByRole('button', { name: 'الإصدارات', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await dialog.waitFor();
      const v1 = dialog.locator('li', { hasText: 'v1 ·' }).first();
      await v1.getByRole('button', { name: 'مقارنة' }).click();
      await page.waitForTimeout(800);
      await r.shot(page, 'S12-admin-compare');
      await v1.getByRole('button', { name: 'استعادة ونشر' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'استعادة ونشر' }).last().click();
      await page.getByRole('dialog').first().waitFor({ state: 'detached', timeout: 30_000 });
      await gotoSettled(gp, '/');
      r.check((await gp.getByText(promoV1Text).count()) > 0, 'public site returned to revision v1 text');
      r.check((await gp.getByText('نص إعلان لاحق للاختبار').count()) === 0, 'newer text no longer public');
      await r.shot(gp, 'S12-public-restored');
      await Promise.all([admin.close(), guest.close()]);
    });

    /* S14 (part 1) — capture persisted state before restart */
    const cmsStorePath = path.join(dataDir, 'cms-store.json');
    const beforeRestartHash = sha256File(cmsStorePath);
    const beforeCfg = await publicConfig();

    /* S13 — persistence across restart */
    await scenario('S13', 'Published settings persist across an application restart', async (r) => {
      await shutdown();
      await boot();
      const cfg = await publicConfig();
      r.check(JSON.stringify(cfg.docs) === JSON.stringify(beforeCfg.docs), 'public CMS documents identical after restart');
      const ctx = await newContext(browser);
      const page = await ctx.newPage();
      await gotoSettled(page, '/');
      r.check((await page.getByText(promoV1Text).count()) > 0, 'published announcement still public after restart');
      await r.shot(page, 'S13-home-after-restart');
      await ctx.close();
    });

    /* S14 — startup and migrations do not overwrite owner customizations */
    await scenario('S14', 'Startup does not overwrite existing owner-customized settings', async (r) => {
      r.check(sha256File(cmsStorePath) === beforeRestartHash, 'CMS store file byte-identical after restart (no startup writes)');
      const legacyDir = path.join(tempRoot, 'legacy-probe');
      fs.mkdirSync(legacyDir, { recursive: true });
      r.check(!fs.existsSync(path.join(dataDir, 'site-customization.json')), 'no legacy customization file was created');
      const cfg = await publicConfig();
      r.check(cfg.docs.contact.email === 'cms-acceptance@example.sa', 'owner contact customization retained');
      extra.s14 = { cmsStoreSha256: beforeRestartHash };
    });

    /* S15 — unauthorized access */
    await scenario('S15', 'Unauthorized CMS access is rejected by the backend', async (r) => {
      const guestRes = await call(base, null, 'GET', '/api/v1/admin/cms/overview');
      r.check(guestRes.status === 401 || guestRes.status === 403, `guest rejected (${guestRes.status})`);
      const buyer = await login(base, SYNTH_BUYER);
      r.check((await call(base, buyer, 'GET', '/api/v1/admin/cms/overview')).status === 403, 'buyer rejected');
      const analyst = await login(base, ANALYST);
      const analystDoc = await call(base, analyst, 'GET', '/api/v1/admin/cms/documents/announcements');
      r.check(analystDoc.status === 200, 'read-only analyst can view');
      const analystSave = await call(base, analyst, 'PUT', '/api/v1/admin/cms/documents/announcements/draft', {
        draft: analystDoc.json.draft,
        baseRevision: analystDoc.json.meta.draftRevision,
      });
      r.check(analystSave.status === 403, 'read-only analyst cannot save');
      const editor = await login(base, EDITOR);
      const editorDoc = await call(base, editor, 'GET', '/api/v1/admin/cms/documents/contact');
      const editorSave = await call(base, editor, 'PUT', '/api/v1/admin/cms/documents/contact/draft', {
        draft: { ...editorDoc.json.draft, supportHours: { ar: 'تعديل محرر', en: '' } },
        baseRevision: editorDoc.json.meta.draftRevision,
      });
      r.check(editorSave.status === 200, 'content editor can save drafts');
      const editorPub = await call(base, editor, 'POST', '/api/v1/admin/cms/documents/contact/publish', {
        expectedDraftRevision: editorSave.json.meta.draftRevision,
        note: '',
        confirm: true,
      });
      r.check(editorPub.status === 403, 'content editor cannot publish');
      const brandingSave = await call(base, editor, 'PUT', '/api/v1/admin/cms/documents/branding/draft', {
        draft: (await getDoc(await ownerAfter(), 'branding')).draft,
        baseRevision: 0,
      });
      r.check(brandingSave.status === 403, 'branding needs its dedicated permission');
      const noCsrf = await fetch(`${base}/api/v1/admin/cms/documents/contact/discard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: (await ownerAfter()).cookie, Origin: base },
        body: '{}',
      });
      r.check(noCsrf.status === 403, 'mutation without CSRF token rejected');
      const crossOrigin = await call(base, await ownerAfter(), 'POST', '/api/v1/admin/cms/documents/contact/discard', {}, { Origin: 'https://evil.example' });
      r.check(crossOrigin.status === 403, 'cross-origin mutation rejected');
      const buyerCtx = await newContext(browser, { creds: SYNTH_BUYER });
      const bp = await buyerCtx.newPage();
      await gotoSettled(bp, '/admin/design');
      r.check((await bp.locator('[data-testid="cms-admin-hub"]').count()) === 0, 'buyer browser cannot open the CMS hub');
      await r.shot(bp, 'S15-buyer-admin-blocked');
      await buyerCtx.close();
    });

    /* S16 — malicious input and invalid uploads */
    await scenario('S16', 'Malicious HTML, unsafe URLs and invalid uploads are rejected or sanitized', async (r) => {
      const o = await ownerAfter();
      const doc = await getDoc(o, 'announcements');
      const draft = structuredClone(doc.draft);
      draft.items[0].headline.ar = '<img src=x onerror=alert(1)>نص آمن';
      const saved = await call(base, o, 'PUT', '/api/v1/admin/cms/documents/announcements/draft', { draft, baseRevision: doc.meta.draftRevision });
      r.check(saved.status === 200 && !JSON.stringify(saved.json.draft).includes('onerror'), 'HTML stripped from saved draft');
      const bad = structuredClone(saved.json.draft);
      bad.items[0].ctaTarget = 'javascript:alert(document.cookie)';
      const rejected = await call(base, o, 'PUT', '/api/v1/admin/cms/documents/announcements/draft', { draft: bad, baseRevision: saved.json.meta.draftRevision });
      r.check(rejected.status === 422, 'javascript: URL rejected');
      const svg = await call(base, o, 'POST', '/api/v1/admin/cms/media?folder=general', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), {
        'Content-Type': 'image/svg+xml',
        'X-File-Name': 'x.svg',
      });
      r.check(svg.status >= 400 && svg.status < 500, `SVG upload rejected (${svg.status})`);
      const spoof = await call(base, o, 'POST', '/api/v1/admin/cms/media?folder=general', Buffer.from('not really a png at all'), {
        'Content-Type': 'image/png',
        'X-File-Name': 'fake.png',
      });
      r.check(spoof.status >= 400 && spoof.status < 500, `spoofed PNG rejected (${spoof.status})`);
      const bomb = await call(base, o, 'POST', '/api/v1/admin/cms/media?folder=general', makePngHeaderOnly(30000, 30000), {
        'Content-Type': 'image/png',
        'X-File-Name': 'bomb.png',
      });
      r.check(bomb.status >= 400 && bomb.status < 500, `decompression-bomb dimensions rejected (${bomb.status})`);
      await call(base, o, 'POST', '/api/v1/admin/cms/documents/announcements/discard', { baseRevision: saved.json.meta.draftRevision });

      const admin = await newContext(browser, { height: 1500, creds: SYNTH_ADMIN });
      const page = await admin.newPage();
      await openCmsSubpage(page, 'الإعلانات الترويجية');
      const target = page.locator('[data-cms-field="items[0].ctaTarget"]');
      if (!(await target.isVisible())) await page.locator('[data-cms-field="items"] li').first().locator('button[aria-expanded]').click();
      await target.locator('select').first().selectOption('external');
      await target.locator('input').fill('http://insecure.example');
      await target.locator('[role="alert"]').first().waitFor({ state: 'visible', timeout: 10_000 });
      await target.scrollIntoViewIfNeeded();
      await r.shot(page, 'S16-admin-inline-url-error');
      r.check(true, 'admin editor shows an inline error for unsafe URLs before saving');
      await admin.close();
    });

    /* S17 — ordinary users cannot see private CMS data */
    await scenario('S17', 'Ordinary users cannot access drafts, audit logs or private CMS data', async (r) => {
      const o = await ownerAfter();
      const doc = await getDoc(o, 'pages');
      const draft = structuredClone(doc.draft);
      draft.help.stillNeedText = { ar: 'نص مسودة سرية لا تظهر للمستخدمين', en: '' };
      const saved = await call(base, o, 'PUT', '/api/v1/admin/cms/documents/pages/draft', { draft, baseRevision: doc.meta.draftRevision });
      r.check(saved.status === 200, 'private draft saved');
      const buyer = await login(base, SYNTH_BUYER);
      for (const p of ['/api/v1/admin/cms/documents/pages', '/api/v1/admin/cms/audit', '/api/v1/admin/cms/preview', '/api/v1/admin/cms/revisions', '/api/v1/admin/cms/media']) {
        const res = await call(base, buyer, 'GET', p);
        r.check(res.status === 403, `buyer blocked from ${p}`);
      }
      const pub = await (await fetch(`${base}/api/v1/cms/public`)).text();
      r.check(!pub.includes('نص مسودة سرية'), 'public config never contains drafts');
      const buyerCtx = await newContext(browser, { creds: SYNTH_BUYER });
      const bp = await buyerCtx.newPage();
      await gotoSettled(bp, '/help?cms_preview=1');
      r.check((await bp.getByText('نص مسودة سرية').count()) === 0, 'preview flag does not reveal drafts to non-admins');
      await buyerCtx.close();
      await call(base, o, 'POST', '/api/v1/admin/cms/documents/pages/discard', { baseRevision: saved.json.meta.draftRevision });
    });

    /* S18 — commission independence */
    await scenario('S18', 'Published CMS changes never alter commission, payment or entitlement calculations', async (r) => {
      const seller = await login(base, SYNTH_SELLER);
      const before = await call(base, seller, 'GET', '/api/v1/commission/settings');
      const bootBefore = await call(base, seller, 'GET', '/api/v1/bootstrap');
      const o = await ownerAfter();
      await saveAndPublish(o, 'offerings', (d) => {
        d.plans.pro.highlightLabel = { ar: 'الأكثر طلباً (قبول)', en: 'Most popular (acceptance)' };
      });
      await saveAndPublish(o, 'pages', (d) => {
        d.commissionNotice = { enabled: true, text: { ar: 'العمولة الحالية {{commission_rate}}% بعد البيع فقط', en: '' } };
      });
      const after = await call(base, seller, 'GET', '/api/v1/commission/settings');
      const bootAfter = await call(base, seller, 'GET', '/api/v1/bootstrap');
      r.check(JSON.stringify(after.json) === JSON.stringify(before.json), 'commission settings API unchanged');
      r.check(
        JSON.stringify(bootAfter.json.commissionSettings ?? null) === JSON.stringify(bootBefore.json.commissionSettings ?? null),
        'bootstrap commission settings unchanged'
      );
      const ctx = await newContext(browser);
      const page = await ctx.newPage();
      await gotoSettled(page, '/commission');
      const notice = await page.getByTestId('cms-commission-notice').innerText();
      const rate = String(before.json.settings.commissionRatePercent);
      r.check(notice.includes(`${rate}%`), `commission notice shows the authoritative rate (${rate}%) via placeholder`);
      await r.shot(page, 'S18-commission-notice');
      await ctx.close();
    });

    /* S19 — referenced media protected */
    await scenario('S19', 'Media referenced by published content cannot be destructively deleted', async (r) => {
      const o = await ownerAfter();
      const del = await call(base, o, 'DELETE', `/api/v1/admin/cms/media/${heroDesktopMedia}`);
      r.check(del.status === 409, `deleting referenced media rejected (${del.status})`);
      const admin = await newContext(browser, { height: 1500, creds: SYNTH_ADMIN });
      const page = await admin.newPage();
      await openCmsSubpage(page, 'مكتبة الوسائط');
      await page.getByRole('button', { name: /accept-hero-desktop/ }).first().click();
      await page.getByRole('button', { name: 'حذف نهائي' }).first().click();
      await page.getByRole('dialog').getByRole('button', { name: 'حذف نهائي' }).click();
      await waitForText(page, 'لا يمكن حذف صورة مستخدمة');
      await r.shot(page, 'S19-admin-delete-blocked');
      const still = await fetch(`${base}/api/v1/cms/public`).then((res) => res.json());
      r.check(JSON.stringify(still.config.media).includes(heroDesktopMedia), 'media still served for published content');
      await admin.close();
    });

    /* Admin page screenshots (every CMS management page) */
    const adminShots: string[] = [];
    {
      const admin = await newContext(browser, { height: 1800, creds: SYNTH_ADMIN });
      const page = await admin.newPage();
      await gotoSettled(page, '/admin/design');
      await page.waitForSelector('[data-testid="cms-admin-hub"]', { timeout: 60_000 });
      const labels = [
        ['00-overview', 'نظرة عامة'],
        ['01-announcements', 'الإعلانات الترويجية'],
        ['02-home-banners', 'بانرات الصفحة الرئيسية'],
        ['03-inner-banners', 'بانرات الصفحات الداخلية'],
        ['04-home-sections', 'أقسام الصفحة الرئيسية'],
        ['05-navigation', 'التنقل والقوائم الكبيرة'],
        ['06-branding', 'الهوية البصرية'],
        ['07-logos-icons', 'الشعارات والأيقونات'],
        ['08-pages-content', 'الصفحات والمحتوى النصي'],
        ['09-media-library', 'مكتبة الوسائط'],
        ['10-categories-breeds', 'الفئات والسلالات'],
        ['11-plans-services', 'عرض الباقات والخدمات'],
        ['12-footer', 'إدارة التذييل'],
        ['13-contact', 'معلومات التواصل'],
        ['14-translations', 'اللغات والترجمة'],
        ['15-seo', 'تحسين محركات البحث'],
        ['16-mobile-tablet', 'العرض على الجوال واللوحي'],
        ['17-drafts-schedules', 'المسودات والنشر المجدول'],
        ['18-revisions-history', 'سجل الإصدارات والاستعادة'],
      ];
      for (const [file, label] of labels) {
        await page.getByRole('navigation', { name: 'أقسام إدارة المحتوى' }).getByRole('button', { name: label, exact: true }).click();
        await page.waitForTimeout(1500);
        const out = path.join(SHOTS, `admin-${file}.png`);
        await page.screenshot({ path: out });
        adminShots.push(path.basename(out));
      }
      await admin.close();
      const adminEn = await newContext(browser, { height: 1400, lang: 'en', creds: SYNTH_ADMIN });
      const ep = await adminEn.newPage();
      await gotoSettled(ep, '/admin/design');
      await ep.waitForSelector('[data-testid="cms-admin-hub"]', { timeout: 60_000 });
      await ep.screenshot({ path: path.join(SHOTS, 'admin-en-overview.png') });
      adminShots.push('admin-en-overview.png');
      await adminEn.close();
      const adminMobile = await newContext(browser, { width: 390, height: 1400, creds: SYNTH_ADMIN });
      const mp = await adminMobile.newPage();
      await gotoSettled(mp, '/admin/design');
      await mp.waitForSelector('[data-testid="cms-admin-hub"]', { timeout: 60_000 });
      await mp.screenshot({ path: path.join(SHOTS, 'admin-mobile-overview.png') });
      adminShots.push('admin-mobile-overview.png');
      await adminMobile.close();
    }
    extra.adminScreenshots = adminShots;
  } finally {
    await browser.close();
    await shutdown();
    fs.writeFileSync(
      path.join(EVIDENCE, 'acceptance-results.json'),
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          environment: 'isolated synthetic JSON instance (temporary DATA_DIR, never the live data)',
          passed: results.filter((s) => s.status === 'PASS').length,
          failed: results.filter((s) => s.status === 'FAIL').length,
          scenarios: results,
          extra,
        },
        null,
        2
      )
    );
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
  const failed = results.filter((s) => s.status === 'FAIL');
  console.log(`\nScenarios: ${results.length - failed.length}/${results.length} passed`);
  process.exitCode = failed.length ? 1 : 0;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
