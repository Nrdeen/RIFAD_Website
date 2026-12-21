/**
 * RIFAD-009A lab measurements (isolated loopback, not port 3002).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';
import { freeLoopbackPort, startIsolatedMirbah } from '../tests/helpers/isolatedMirbahHarness.ts';
import { seedSiteSearchBulkListings } from '../tests/helpers/siteSearchBulkSeed.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs/audit/remediation/rifad-phase-009a-performance-correctness');
fs.mkdirSync(OUT, { recursive: true });

function pct(sorted: number[], p: number) {
  return sorted[Math.floor(sorted.length * p)] || 0;
}

async function measureFcpSamples(
  baseUrl: string,
  label: string,
  contextOptions: Record<string, unknown>,
  runs: number,
  cold: boolean
) {
  const browser = await chromium.launch();
  const samples: { fcpMs: number | null; dclMs: number | null }[] = [];
  for (let i = 0; i < runs; i++) {
    const context = await browser.newContext(contextOptions as never);
    const page = await context.newPage();
    if (cold) await context.clearCookies();
    await page.goto(`${baseUrl}/`, { waitUntil: 'load', timeout: 120_000 });
    await page.waitForTimeout(200);
    const timing = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      const paintFallback = nav ? nav.domContentLoadedEventEnd - nav.startTime : null;
      return {
        fcpMs: fcp ? fcp.startTime : paintFallback,
        dclMs: nav ? nav.domContentLoadedEventEnd - nav.startTime : null,
        loadMs: nav ? nav.loadEventEnd - nav.startTime : null,
      };
    });
    samples.push(timing);
    await context.close();
  }
  await browser.close();
  const fcps = samples.map((s) => s.fcpMs).filter((v): v is number => v != null);
  fcps.sort((a, b) => a - b);
  return {
    label,
    cold,
    waitUntil: 'domcontentloaded',
    runs,
    medianFcpMs: fcps.length ? Math.round(fcps[Math.floor(fcps.length / 2)]) : null,
    p95FcpMs: fcps.length ? Math.round(pct(fcps, 0.95)) : null,
    samples,
  };
}

async function timedFetch(url: string) {
  const t0 = performance.now();
  const res = await fetch(url);
  await res.arrayBuffer().catch(() => null);
  return { status: res.status, ms: performance.now() - t0 };
}

async function mixedWorkloadStep(baseUrl: string, concurrency: number) {
  const workflows = [
    `${baseUrl}/api/v1/health`,
    `${baseUrl}/api/v1/bootstrap`,
    `${baseUrl}/api/v1/listings?limit=24`,
    `${baseUrl}/api/v1/search?q=${encodeURIComponent('نعيمي')}`,
    `${baseUrl}/api/v1/listings?limit=6&q=${encodeURIComponent('حائل')}`,
  ];
  const latencies: number[] = [];
  let ok = 0;
  let err = 0;
  let rateLimited = 0;
  const started = performance.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (const url of workflows) {
        const r = await timedFetch(url);
        latencies.push(r.ms);
        if (r.status === 200) ok++;
        else if (r.status === 429) rateLimited++;
        else err++;
      }
    })
  );
  latencies.sort((a, b) => a - b);
  return {
    concurrency,
    totalRequests: concurrency * workflows.length,
    durationMs: Math.round(performance.now() - started),
    ok,
    err,
    rateLimited,
    p50Ms: Math.round(pct(latencies, 0.5)),
    p95Ms: Math.round(pct(latencies, 0.95)),
    p99Ms: Math.round(pct(latencies, 0.99)),
  };
}

const port = await freeLoopbackPort();
if (port === 3002) throw new Error('refuse 3002');

const isolated = await startIsolatedMirbah({
  serveFrontend: true,
  afterDataDirReady: async (d) => {
    await seedSiteSearchBulkListings(d, { fillerCount: 1600 });
  },
  env: {
    PORT: String(port),
    BIND_HOST: '127.0.0.1',
    AI_PROVIDER: 'mock',
    NODE_ENV: 'development',
  },
});

const baseUrl = isolated.baseUrl;

const fcpReport = {
  capturedAt: new Date().toISOString(),
  baseUrl,
  port,
  note:
    '009 desktop ~5.1s used networkidle + first isolated run (dev-style assets). 009A uses domcontentloaded + median of 5 runs.',
  desktop: await measureFcpSamples(
    baseUrl,
    'desktop-1440',
    { viewport: { width: 1440, height: 900 }, locale: 'ar-SA' },
    5,
    true
  ),
  mobile: await measureFcpSamples(
    baseUrl,
    'mobile-iPhone13-throttled',
    {
      ...devices['iPhone 13'],
      locale: 'ar-SA',
    },
    5,
    true
  ),
};
fs.writeFileSync(path.join(OUT, '07_REPRODUCIBLE_FRONTEND_PERFORMANCE.json'), JSON.stringify(fcpReport, null, 2));

const loadSteps = [];
for (const c of [10, 25, 50, 100, 250]) {
  loadSteps.push(await mixedWorkloadStep(baseUrl, c));
}
fs.writeFileSync(path.join(OUT, '06_MIXED_LOAD_TEST_RESULTS.json'), JSON.stringify({ baseUrl, port, steps: loadSteps }, null, 2));

await isolated.close();
console.log(JSON.stringify({ ok: true, port, fcpDesktop: fcpReport.desktop.medianFcpMs }));