/**
 * RIPP-31 visual/a11y/responsive regression: pre-CMS baseline (rollback snapshot overlay) vs current code,
 * both on isolated synthetic data. Never touches the live data directory or the :3002 preview.
 *
 *   npx tsx scripts/rifad-cms-visual-regression.ts
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium, type Browser, type Page } from 'playwright';
import { DEFAULT_ISOLATED_ENV, freeLoopbackPort, seedSyntheticJsonStore } from '../tests/helpers/isolatedMirbahHarness';
import { SYNTH_ADMIN } from '../tests/helpers/cmsTestKit';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT = path.join(ROOT, 'rollback-snapshots/pre-rifad-dynamic-cms-20261220');
const EVIDENCE = path.join(ROOT, 'docs/audit/remediation/rifad-dynamic-cms-owner-management/evidence/visual');
const SHOTS = path.join(EVIDENCE, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'rifad-visual-'));
const BASELINE_ROOT = path.join(temp, 'baseline-app');

function prepareBaseline(): void {
  fs.mkdirSync(BASELINE_ROOT, { recursive: true });
  for (const file of ['server.ts', 'index.html', 'package.json', 'tsconfig.json', 'metadata.json']) {
    if (fs.existsSync(path.join(ROOT, file))) fs.copyFileSync(path.join(ROOT, file), path.join(BASELINE_ROOT, file));
  }
  for (const dir of ['src', 'server', 'drizzle']) {
    fs.cpSync(path.join(ROOT, dir), path.join(BASELINE_ROOT, dir), { recursive: true });
  }
  // Overlay every pre-change file from the rollback snapshot (public assets are shared read-only).
  for (const entry of fs.readdirSync(SNAPSHOT)) {
    if (entry === 'public' || entry === 'scripts' || entry === 'tests') continue;
    fs.cpSync(path.join(SNAPSHOT, entry), path.join(BASELINE_ROOT, entry), { recursive: true, force: true });
  }
  // The current Vite config only adds the cache-dir override needed to isolate this run.
  fs.copyFileSync(path.join(ROOT, 'vite.config.ts'), path.join(BASELINE_ROOT, 'vite.config.ts'));
  const link = (name: string) => {
    const res = spawnSync('cmd', ['/c', 'mklink', '/J', path.join(BASELINE_ROOT, name), path.join(ROOT, name)], { stdio: 'ignore' });
    if (res.status !== 0) throw new Error(`junction ${name} failed`);
  };
  link('node_modules');
  link('public');
}

interface RunningApp {
  name: string;
  base: string;
  child: ChildProcess;
  dataDir: string;
}

function waitReady(port: number, timeoutMs = 120_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const tick = () =>
      http
        .get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (res) => {
          res.resume();
          if (res.statusCode === 200) return resolve();
          if (Date.now() > deadline) return reject(new Error(`app on ${port} not ready`));
          setTimeout(tick, 300);
        })
        .on('error', () => (Date.now() > deadline ? reject(new Error(`app on ${port} not ready`)) : setTimeout(tick, 300)));
    tick();
  });
}

async function startApp(name: string, cwd: string): Promise<RunningApp> {
  const dataDir = path.join(temp, `${name}-data`);
  await seedSyntheticJsonStore(dataDir);
  const port = await freeLoopbackPort();
  const base = `http://127.0.0.1:${port}`;
  // Minimal OS variables only: the project .env and any shell secrets never reach these instances.
  const osEnv = Object.fromEntries(
    ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'TEMP', 'TMP', 'USERPROFILE', 'LOCALAPPDATA', 'APPDATA', 'HOMEDRIVE', 'HOMEPATH', 'ComSpec']
      .filter((k) => process.env[k] !== undefined)
      .map((k) => [k, process.env[k] as string])
  );
  const env: Record<string, string> = {
    ...osEnv,
    ...DEFAULT_ISOLATED_ENV,
    NODE_ENV: 'development',
    DATA_DIR: dataDir,
    PORT: String(port),
    APP_PORT: String(port),
    APP_URL: base,
    DISABLE_HMR: 'true',
    VITE_CACHE_DIR: path.join(temp, `${name}-vite-cache`),
  };
  const log = fs.openSync(path.join(temp, `${name}.log`), 'w');
  // `startServer({ env })` instead of running server.ts as an entry point (which would load <project>/.env).
  const entry = `const { pathToFileURL } = await import('node:url');
const m = await import(pathToFileURL(${JSON.stringify(path.join(cwd, 'server.ts'))}).href);
await m.startServer({ serveFrontend: true, env: process.env });`;
  const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', entry], { cwd, env, stdio: ['ignore', log, log] });
  await waitReady(port);
  return { name, base, child, dataDir };
}

function stopApp(app: RunningApp): Promise<void> {
  return new Promise((resolve) => {
    if (app.child.exitCode !== null) return resolve();
    app.child.once('exit', () => resolve());
    app.child.kill();
    setTimeout(resolve, 5000);
  });
}

async function capture(browser: Browser, app: RunningApp, route: string, opts: { width: number; height: number; lang: 'ar' | 'en'; theme: 'light' | 'dark' }, file: string) {
  const ctx = await browser.newContext({
    viewport: { width: opts.width, height: opts.height },
    locale: opts.lang === 'en' ? 'en-US' : 'ar-SA',
    reducedMotion: 'reduce',
  });
  await ctx.addInitScript(
    ({ lang, theme }) => {
      localStorage.setItem('souq-lang', lang);
      localStorage.setItem('souq-theme', theme);
    },
    { lang: opts.lang, theme: opts.theme }
  );
  const page = await ctx.newPage();
  await page.goto(`${app.base}${route}`, { waitUntil: 'networkidle', timeout: 180_000 });
  await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: file });
  await ctx.close();
}

// Plain JavaScript (not transpiled) so no build helpers leak into the browser context.
const COMPARE_IN_PAGE = `async ({ a, b }) => {
  const loadImage = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
  const [ia, ib] = await Promise.all([loadImage(a), loadImage(b)]);
  const w = Math.min(ia.width, ib.width);
  const h = Math.min(ia.height, ib.height);
  const canvases = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; });
  const [xa, xb, xd] = canvases.map((c) => c.getContext('2d'));
  xa.drawImage(ia, 0, 0);
  xb.drawImage(ib, 0, 0);
  const da = xa.getImageData(0, 0, w, h).data;
  const db = xb.getImageData(0, 0, w, h).data;
  const out = xd.createImageData(w, h);
  let diff = 0;
  for (let i = 0; i < da.length; i += 4) {
    const delta = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
    const changed = delta > 48;
    if (changed) diff++;
    out.data[i] = changed ? 255 : da[i] * 0.3;
    out.data[i + 1] = changed ? 0 : da[i + 1] * 0.3;
    out.data[i + 2] = changed ? 0 : da[i + 2] * 0.3;
    out.data[i + 3] = 255;
  }
  xd.putImageData(out, 0, 0);
  return { ratio: diff / (w * h), width: w, height: h, png: canvases[2].toDataURL('image/png') };
}`;

async function compareImages(page: Page, a: string, b: string, diffOut: string): Promise<{ ratio: number; width: number; height: number }> {
  const toData = (f: string) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`;
  const result = (await page.evaluate(`(${COMPARE_IN_PAGE})(${JSON.stringify({ a: toData(a), b: toData(b) })})`)) as {
    ratio: number;
    width: number;
    height: number;
    png: string;
  };
  fs.writeFileSync(diffOut, Buffer.from(result.png.split(',')[1], 'base64'));
  return { ratio: result.ratio, width: result.width, height: result.height };
}

async function adminCookies(base: string) {
  const res = await fetch(`${base}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify(SYNTH_ADMIN),
  });
  if (res.status !== 200) throw new Error(`admin login ${res.status}`);
  await res.json();
  return res.headers.getSetCookie().map((line) => {
    const [pair, ...rest] = line.split(';');
    const eq = pair.indexOf('=');
    const p = rest.find((x) => x.trim().toLowerCase().startsWith('path='));
    return {
      name: pair.slice(0, eq).trim(),
      value: pair.slice(eq + 1).trim(),
      domain: '127.0.0.1',
      path: p ? p.split('=')[1].trim() : '/',
      httpOnly: line.toLowerCase().includes('httponly'),
      secure: false,
      sameSite: 'Lax' as const,
    };
  });
}

async function axeScan(browser: Browser, base: string, route: string, cookies?: Awaited<ReturnType<typeof adminCookies>>) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-SA', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => {
    localStorage.setItem('souq-lang', 'ar');
    localStorage.setItem('souq-theme', 'light');
  });
  if (cookies) await ctx.addCookies(cookies);
  const page = await ctx.newPage();
  await page.goto(`${base}${route}`, { waitUntil: 'networkidle', timeout: 180_000 });
  await page.waitForTimeout(1000);
  const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  await ctx.close();
  return res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }));
}

async function axeAdminSubpage(browser: Browser, base: string, label: string, cookies: Awaited<ReturnType<typeof adminCookies>>) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1200 }, locale: 'ar-SA', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => localStorage.setItem('souq-lang', 'ar'));
  await ctx.addCookies(cookies);
  const page = await ctx.newPage();
  try {
    await page.goto(`${base}/admin/design`, { waitUntil: 'networkidle', timeout: 180_000 });
    await page.waitForSelector('[data-testid="cms-admin-hub"]', { timeout: 60_000 });
    await page.getByRole('navigation', { name: 'أقسام إدارة المحتوى' }).getByRole('button', { name: label, exact: true }).click();
    await page.waitForTimeout(1500);
    const res = await new AxeBuilder({ page }).include('[data-testid="cms-admin-hub"]').withTags(['wcag2a', 'wcag2aa']).analyze();
    return res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes[0]?.target }));
  } catch (err) {
    await page.screenshot({ path: path.join(SHOTS, `axe-admin-error-${Date.now()}.png`) }).catch(() => {});
    return { error: err instanceof Error ? err.message.split('\n')[0] : String(err) };
  } finally {
    await ctx.close();
  }
}

async function overflowSweep(browser: Browser, base: string) {
  const widths = [320, 360, 375, 414, 768, 820, 1024, 1280, 1440, 1920];
  const routes = ['/', '/listings', '/breeders', '/pricing', '/about', '/contact', '/help', '/rules', '/services'];
  const combos: Array<{ lang: 'ar' | 'en'; theme: 'light' | 'dark' }> = [
    { lang: 'ar', theme: 'light' },
    { lang: 'en', theme: 'light' },
    { lang: 'ar', theme: 'dark' },
  ];
  const rows: Array<{ route: string; width: number; lang: string; theme: string; scrollWidth: number; clientWidth: number; overflow: boolean }> = [];
  for (const combo of combos) {
    const widthSet = combo.lang === 'ar' && combo.theme === 'light' ? widths : [320, 768, 1440];
    for (const width of widthSet) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, locale: combo.lang === 'en' ? 'en-US' : 'ar-SA', reducedMotion: 'reduce' });
      await ctx.addInitScript(
        ({ lang, theme }) => {
          localStorage.setItem('souq-lang', lang);
          localStorage.setItem('souq-theme', theme);
        },
        combo
      );
      const page = await ctx.newPage();
      for (const route of routes) {
        await page.goto(`${base}${route}`, { waitUntil: 'networkidle', timeout: 180_000 });
        await page.waitForTimeout(500);
        const m = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
        rows.push({ route, width, lang: combo.lang, theme: combo.theme, ...m, overflow: m.scrollWidth > m.clientWidth + 1 });
      }
      await ctx.close();
    }
  }
  return rows;
}

async function cacheChecks(base: string) {
  const out: Record<string, unknown> = {};
  const pub = await fetch(`${base}/api/v1/cms/public`);
  out.publicCacheControl = pub.headers.get('cache-control');
  out.publicEtag = Boolean(pub.headers.get('etag'));
  const notModified = await fetch(`${base}/api/v1/cms/public`, { headers: { 'If-None-Match': pub.headers.get('etag') || '' } });
  out.publicConditional304 = notModified.status === 304;
  const manifest = await fetch(`${base}/site.webmanifest`);
  out.manifestStatus = manifest.status;
  out.manifestCacheControl = manifest.headers.get('cache-control');
  const sw = await (await fetch(`${base}/sw.js`)).text();
  out.swNeverCachesApi = /\/api\//.test(sw);
  out.swShellVersion = (sw.match(/rifad-pwa-shell-v\d+/) || [''])[0];
  const preview = await fetch(`${base}/?cms_preview=1`);
  out.previewFrameOptions = preview.headers.get('x-frame-options');
  out.previewRobots = preview.headers.get('x-robots-tag');
  out.previewCacheControl = preview.headers.get('cache-control');
  const home = await fetch(`${base}/`);
  out.homeFrameOptions = home.headers.get('x-frame-options');
  const cookie = (await adminCookies(base)).map((c) => `${c.name}=${c.value}`).join('; ');
  const admin = await fetch(`${base}/api/v1/admin/cms/overview`, { headers: { Cookie: cookie } });
  out.adminCacheControl = admin.headers.get('cache-control');
  out.adminStatus = admin.status;
  return out;
}

async function main(): Promise<void> {
  prepareBaseline();
  const baseline = await startApp('baseline', BASELINE_ROOT);
  const current = await startApp('current', ROOT);
  const browser = await chromium.launch({ headless: true });
  const report: Record<string, unknown> = { generatedAt: new Date().toISOString(), environment: 'isolated synthetic JSON instances' };
  try {
    const shots: Array<{ route: string; variant: string; ratio: number; size: string; baseline: string; current: string; diff: string }> = [];
    const routes = ['/', '/pricing', '/about', '/contact', '/help', '/rules', '/how', '/services', '/breeds', '/listings', '/breeders', '/commission'];
    const variants: Array<{ id: string; width: number; height: number; lang: 'ar' | 'en'; theme: 'light' | 'dark'; routes?: string[] }> = [
      { id: 'desktop-ar-light', width: 1440, height: 900, lang: 'ar', theme: 'light' },
      { id: 'mobile-ar-light', width: 390, height: 844, lang: 'ar', theme: 'light' },
      { id: 'tablet-ar-light', width: 820, height: 1180, lang: 'ar', theme: 'light', routes: ['/', '/pricing', '/contact'] },
      { id: 'desktop-en-light', width: 1440, height: 900, lang: 'en', theme: 'light', routes: ['/', '/pricing', '/about'] },
      { id: 'desktop-ar-dark', width: 1440, height: 900, lang: 'ar', theme: 'dark', routes: ['/', '/pricing', '/contact'] },
      { id: 'mobile-ar-dark', width: 390, height: 844, lang: 'ar', theme: 'dark', routes: ['/', '/about'] },
    ];
    const axeRoutes = ['/', '/pricing', '/about', '/contact', '/help', '/rules', '/breeders', '/listings'];
    const axe: Record<string, { baseline: unknown; current: unknown }> = {};
    for (const route of axeRoutes) {
      axe[route] = { baseline: await axeScan(browser, baseline.base, route), current: await axeScan(browser, current.base, route) };
      console.log(`axe ${route}`);
    }
    report.axePublic = axe;
    const adminAxe: Record<string, unknown> = {};
    for (const label of ['نظرة عامة', 'الإعلانات الترويجية', 'بانرات الصفحة الرئيسية', 'مكتبة الوسائط', 'الهوية البصرية', 'اللغات والترجمة']) {
      adminAxe[label] = await axeAdminSubpage(browser, current.base, label, await adminCookies(current.base));
      console.log(`axe admin ${label}`);
    }
    report.axeAdminCms = adminAxe;

    const comparePage = await (await browser.newContext()).newPage();
    for (const v of variants) {
      for (const route of v.routes || routes) {
        const slug = route === '/' ? 'home' : route.slice(1);
        const fb = path.join(SHOTS, `baseline-${slug}-${v.id}.png`);
        const fc = path.join(SHOTS, `current-${slug}-${v.id}.png`);
        const fd = path.join(SHOTS, `diff-${slug}-${v.id}.png`);
        await capture(browser, baseline, route, v, fb);
        await capture(browser, current, route, v, fc);
        const cmp = await compareImages(comparePage, fb, fc, fd);
        shots.push({ route, variant: v.id, ratio: Number(cmp.ratio.toFixed(5)), size: `${cmp.width}x${cmp.height}`, baseline: path.basename(fb), current: path.basename(fc), diff: path.basename(fd) });
        console.log(`compare ${route} ${v.id}: ${(cmp.ratio * 100).toFixed(3)}%`);
      }
    }
    report.visualComparison = shots;

    report.overflow = await overflowSweep(browser, current.base);
    report.cacheAndPwa = await cacheChecks(current.base);
  } finally {
    await browser.close();
    await stopApp(baseline);
    await stopApp(current);
    fs.writeFileSync(path.join(EVIDENCE, 'visual-regression-results.json'), JSON.stringify(report, null, 2));
    for (const name of ['baseline', 'current']) {
      const logFile = path.join(temp, `${name}.log`);
      if (fs.existsSync(logFile)) fs.copyFileSync(logFile, path.join(EVIDENCE, `${name}-server.log`));
    }
    // Remove the junctions first; never recurse into a folder that could still point at the real project.
    const unlinked = ['node_modules', 'public'].every((name) => {
      const p = path.join(BASELINE_ROOT, name);
      if (fs.existsSync(p)) spawnSync('cmd', ['/c', 'rmdir', p], { stdio: 'ignore' });
      return !fs.existsSync(p);
    });
    if (unlinked) fs.rmSync(temp, { recursive: true, force: true });
    else console.warn(`junctions still present; temporary folder kept at ${temp}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
