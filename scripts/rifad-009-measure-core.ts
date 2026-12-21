/**
 * RIFAD-009 measurements (isolated loopback, no port 3002).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';
import { freeLoopbackPort, startIsolatedMirbah } from '../tests/helpers/isolatedMirbahHarness.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs/audit/remediation/rifad-phase-009-performance-scalability');
const ART = path.join(OUT, 'artifacts');
fs.mkdirSync(ART, { recursive: true });

function bundleStats() {
  const distAssets = path.join(ROOT, 'dist', 'assets');
  const files = fs.existsSync(distAssets)
    ? fs.readdirSync(distAssets).filter((f) => f.endsWith('.js') || f.endsWith('.css'))
    : [];
  const entries = files.map((f) => {
    const st = fs.statSync(path.join(distAssets, f));
    return { file: f, bytes: st.size };
  });
  entries.sort((a, b) => b.bytes - a.bytes);
  const totalJs = entries.filter((e) => e.file.endsWith('.js')).reduce((s, e) => s + e.bytes, 0);
  return { capturedAt: new Date().toISOString(), totalJsBytes: totalJs, top: entries.slice(0, 15), fileCount: entries.length };
}

async function measureCwv(baseUrl: string, label: string, contextOptions: Record<string, unknown>) {
  const browser = await chromium.launch();
  const context = await browser.newContext(contextOptions as never);
  const page = await context.newPage();
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle', timeout: 90_000 });
  const timing = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    return {
      domContentLoadedMs: nav ? nav.domContentLoadedEventEnd - nav.startTime : null,
      loadEventEndMs: nav ? nav.loadEventEnd - nav.startTime : null,
      fcpMs: fcp ? fcp.startTime : null,
      transferSize: nav && 'transferSize' in nav ? (nav as PerformanceNavigationTiming).transferSize : null,
    };
  });
  await browser.close();
  return { label, environment: 'lab-loopback', ...timing };
}

async function loadProbe(baseUrl: string, concurrency: number, requests: number) {
  const url = `${baseUrl}/api/v1/listings?limit=24&offset=0`;
  const started = performance.now();
  let ok = 0;
  let rateLimited = 0;
  let errors = 0;
  const latencies: number[] = [];
  const perWorker = Math.ceil(requests / concurrency);
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (let i = 0; i < perWorker; i++) {
        const t0 = performance.now();
        try {
          const res = await fetch(url, { headers: { Accept: 'application/json' } });
          latencies.push(performance.now() - t0);
          if (res.status === 200) ok++;
          else if (res.status === 429) rateLimited++;
          else errors++;
        } catch {
          errors++;
        }
      }
    })
  );
  latencies.sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.5)] || 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
  return {
    concurrency,
    requests,
    durationMs: Math.round(performance.now() - started),
    ok,
    rateLimited,
    errors,
    p50Ms: Math.round(p50),
    p95Ms: Math.round(p95),
  };
}

const port = await freeLoopbackPort();
if (port === 3002) {
  throw new Error('Refusing to bind perf harness to owner review port 3002');
}

const isolated = await startIsolatedMirbah({
  env: {
    PORT: String(port),
    BIND_HOST: '127.0.0.1',
    AI_PROVIDER: 'mock',
    AI_ASSISTANT_ENABLED: 'true',
    STORAGE_BACKEND: 'json',
    RATE_LIMIT_BACKEND: 'json',
  },
  serveFrontend: true,
  seedSynthetic: true,
});

const baseUrl = isolated.baseUrl;
const bundles = bundleStats();
fs.writeFileSync(path.join(OUT, '04_FRONTEND_BUNDLE_METRICS.json'), JSON.stringify(bundles, null, 2));

const cwv = {
  capturedAt: new Date().toISOString(),
  note: 'Lab synthetic — isolated harness; not field CWV',
  baseUrl,
  port,
  samples: [
    await measureCwv(baseUrl, 'desktop-1440', { viewport: { width: 1440, height: 900 }, locale: 'ar-SA' }),
    await measureCwv(baseUrl, 'mobile-iPhone13', { ...devices['iPhone 13'], locale: 'ar-SA' }),
  ],
};
fs.writeFileSync(path.join(OUT, '03_CORE_WEB_VITALS_RESULTS.json'), JSON.stringify(cwv, null, 2));

const loadSteps = [];
for (const c of [10, 25, 50, 100, 250]) {
  const step = await loadProbe(baseUrl, c, c * 2);
  loadSteps.push(step);
  if (step.rateLimited > 0 && step.ok === 0) break;
}
fs.writeFileSync(path.join(OUT, '08_LOAD_TEST_RESULTS.json'), JSON.stringify({ baseUrl, port, steps: loadSteps }, null, 2));

const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json()).catch(() => ({}));
fs.writeFileSync(
  path.join(OUT, '05_BACKEND_LATENCY_SNAPSHOT.json'),
  JSON.stringify({ health, listingsProbe: loadSteps[0] || null, port }, null, 2)
);

const mem = process.memoryUsage();
fs.writeFileSync(
  path.join(OUT, '11_RELIABILITY_RESOURCE_SNAPSHOT.json'),
  JSON.stringify({ rssMb: Math.round(mem.rss / 1024 / 1024), heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024) }, null, 2)
);

await isolated.close();
console.log(JSON.stringify({ ok: true, port, loadSteps: loadSteps.length }));