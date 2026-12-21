import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from '../../server/auth/password';
import { loadStore } from '../../server/domain/marketplace';
import { startServer } from '../../server';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const liveDataDir = path.resolve(projectRoot, 'data');

export const DEFAULT_ISOLATED_ENV = {
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  RATE_LIMIT_BACKEND: 'json',
  DEMO_ACCOUNTS: 'false',
  AI_ASSISTANT_ENABLED: 'false',
  AI_PROVIDER: 'mock',
  SESSION_SECRET: 'isolated-mirbah-test-secret-32chars',
  TRUST_PROXY: '0',
  BIND_HOST: '127.0.0.1',
  GOOGLE_CLIENT_ID: '',
  GOOGLE_CLIENT_SECRET: '',
  FACEBOOK_APP_ID: '',
  FACEBOOK_APP_SECRET: '',
  SESSION_INCIDENT_TOOLS: 'true',
  SESSION_INCIDENT_ISOLATED: 'true',
  SESSION_INCIDENT_EXECUTE: 'true',
  SESSION_INCIDENT_EXECUTE_USER_IDS: 'usr_synth_incident_target',
} as const;

export interface IsolatedMirbahHandle {
  tempRoot: string;
  dataDir: string;
  port: number;
  baseUrl: string;
  origin: string;
  server: Awaited<ReturnType<typeof startServer>>;
  close(): Promise<void>;
}

export interface StartIsolatedMirbahOptions {
  env?: Record<string, string>;
  serveFrontend?: boolean;
  seedSynthetic?: boolean;
  /** Runs after default synthetic seed, before server bind (e.g. bulk listing fixtures). */
  afterDataDirReady?: (dataDir: string) => void | Promise<void>;
  readyTimeoutMs?: number;
  startServerOpts?: Parameters<typeof startServer>[0];
}

/** Refuse accidental use of the production JSON data directory. */
export function assertIsolatedDataDir(dataDir: string): void {
  const resolved = path.resolve(dataDir);
  const live = path.resolve(liveDataDir);
  if (resolved === live) {
    throw new Error(`Refusing to start tests against live DATA_DIR (${resolved})`);
  }
  const underLive = path.relative(live, resolved);
  if (underLive && !underLive.startsWith('..') && !path.isAbsolute(underLive)) {
    throw new Error(`Refusing DATA_DIR inside live data tree (${resolved})`);
  }
  const liveStore = path.join(live, 'store.json');
  const candidateStore = path.join(resolved, 'store.json');
  if (path.resolve(candidateStore) === path.resolve(liveStore)) {
    throw new Error('Refusing to use live store.json path');
  }
}

async function removeTempRootRobust(tempRoot: string): Promise<void> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      await fs.promises.rm(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      return;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 120 * (attempt + 1)));
    }
  }
  throw lastErr;
}

export async function freeLoopbackPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

async function waitForReady(port: number, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await rawGet(port, '/api/v1/live');
      if (res.status === 200) return;
    } catch {
      // still booting
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`MIRBAH readiness timeout on port ${port}`);
}

function rawGet(port: number, reqPath: string): Promise<{ status: number; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method: 'GET',
        headers: { Host: `127.0.0.1:${port}` },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks) }));
      }
    );
    req.on('error', reject);
    req.end();
  });
}

export async function seedSyntheticJsonStore(dataDir: string): Promise<void> {
  assertIsolatedDataDir(dataDir);
  await fs.promises.mkdir(dataDir, { recursive: true });
  const paths = {
    dataDir,
    storePath: path.join(dataDir, 'store.json'),
    uploadsDir: path.join(dataDir, 'uploads'),
  };
  const store = loadStore(paths);
  const adminId = 'usr_synth_admin';
  const adminPhone = '0593100100';
  const passwordHash = await hashPassword('Synth-Admin-Pass12');
  if (!store.users.some((u) => u.id === adminId)) {
    store.users.push({
      id: adminId,
      phone: adminPhone,
      email: 'synth-admin@example.invalid',
      name: 'Synthetic Admin',
      role: 'admin',
      status: 'active',
      createdAt: new Date().toISOString(),
      phoneVerifiedAt: new Date().toISOString(),
    });
    store.credentials.push({
      userId: adminId,
      passwordHash,
      updatedAt: new Date().toISOString(),
    });
  }
  const synthIncidentId = 'usr_synth_incident_target';
  if (!store.users.some((u) => u.id === synthIncidentId)) {
    store.users.push({
      id: synthIncidentId,
      phone: '0593100199',
      name: 'Harness Incident Target',
      role: 'buyer',
      status: 'active',
      createdAt: new Date().toISOString(),
      phoneVerifiedAt: new Date().toISOString(),
    });
    store.credentials.push({
      userId: synthIncidentId,
      passwordHash: await hashPassword('Synth-Incident-P12'),
      updatedAt: new Date().toISOString(),
    });
  }
  const npromoId = 'usr_mirbah_npromo_seller';
  const npromoPhone = '0598880204';
  if (!store.users.some((u) => u.id === npromoId)) {
    const createdAt = new Date(Date.now() - 120 * 86_400_000).toISOString();
    store.users.push({
      id: npromoId,
      phone: npromoPhone,
      email: 'npromo@example.invalid',
      name: 'Synthetic Npromo Seller',
      role: 'seller',
      status: 'active',
      createdAt,
      phoneVerifiedAt: createdAt,
    });
    store.credentials.push({
      userId: npromoId,
      passwordHash: await hashPassword('MirbahDemo2025!Commission'),
      updatedAt: new Date().toISOString(),
    });
    store.sellers = store.sellers || [];
    if (!store.sellers.some((s) => s.userId === npromoId)) {
      store.sellers.push({
        userId: npromoId,
        displayName: 'مزارع تجريبي (بدون عرض إطلاق)',
        bio: 'حساب تركيبي لاختبار عمولة 1%',
        regionId: 'reg_qassim',
        city: 'بريدة',
        verificationStatus: 'Verified',
        verifiedAt: createdAt,
        yearsExperience: 5,
        specialty: 'نعيمي',
        rating: 0,
        ratingCount: 0,
        totalSales: 3,
      });
    }
    const synthListingId = 'lst_synth_published_harness';
    store.listings = store.listings || [];
    if (!store.listings.some((l) => l.id === synthListingId)) {
      const now = new Date().toISOString();
      store.listings.push({
        id: synthListingId,
        sellerId: npromoId,
        categoryId: 'cat_sheep',
        subCategoryId: 'sub_breeding',
        breedId: 'brd_naimi',
        regionId: 'reg_qassim',
        city: 'بريدة',
        title: 'إعلان تركيبي للمسارات الديناميكية',
        slug: 'synth-published-dynamic-route',
        description: 'بيانات عزل فقط — ليس إعلاناً حقيقياً',
        priceAmount: 3200,
        expectedPrice: null,
        currency: 'SAR',
        sex: 'ذكر',
        ageMonths: 10,
        weightKg: 48,
        quantity: 1,
        isNegotiable: false,
        allowPriceOffers: false,
        vaccinated: true,
        status: 'Published',
        publishedAt: now,
        createdAt: now,
        updatedAt: now,
        isFeatured: false,
        commissionPledgeAccepted: true,
        featuredRequested: false,
        viewsCount: 0,
        images: [],
      });
    }
  }
  await fs.promises.mkdir(paths.uploadsDir, { recursive: true });
  await fs.promises.writeFile(paths.storePath, JSON.stringify(store, null, 2), 'utf8');
  const enterprisePath = path.join(dataDir, 'admin-enterprise-security.json');
  await fs.promises.writeFile(
    enterprisePath,
    JSON.stringify(
      {
        staff: [
          {
            userId: adminId,
            staffRole: 'super_admin',
            status: 'active',
            ownerProtected: false,
            mustChangePassword: false,
            mfaEnabled: false,
            updatedAt: new Date().toISOString(),
          },
        ],
        mfaSecrets: [],
        recoveryCodes: [],
        audit: [],
      },
      null,
      2
    ),
    'utf8'
  );
}

/**
 * Start one MIRBAH instance on a free loopback port with an isolated DATA_DIR.
 * Caller must call `close()` (or use try/finally) to stop the child process only owned here.
 */
export async function startIsolatedMirbah(
  opts: StartIsolatedMirbahOptions = {}
): Promise<IsolatedMirbahHandle> {
  const tempRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-isolated-'));
  const dataDir = path.join(tempRoot, 'data');
  assertIsolatedDataDir(dataDir);
  if (opts.seedSynthetic !== false) {
    await seedSyntheticJsonStore(dataDir);
  }
  if (opts.afterDataDirReady) {
    await opts.afterDataDirReady(dataDir);
  }
  const env: Record<string, string> = {
    ...DEFAULT_ISOLATED_ENV,
    ...(opts.env || {}),
    DATA_DIR: dataDir,
  };
  const port =
    env.PORT && Number.isFinite(Number(env.PORT)) && Number(env.PORT) > 0
      ? Number(env.PORT)
      : await freeLoopbackPort();
  env.PORT = String(port);
  env.APP_URL = `http://127.0.0.1:${port}`;
  assertIsolatedDataDir(env.DATA_DIR);

  const server = await startServer({
    serveFrontend: opts.serveFrontend ?? false,
    env,
    ...(opts.startServerOpts || {}),
  });

  await waitForReady(port, opts.readyTimeoutMs ?? 60_000);
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    tempRoot,
    dataDir,
    port,
    baseUrl,
    origin: baseUrl,
    server,
    async close() {
      await server.close();
      await new Promise((r) => setTimeout(r, 80));
      await removeTempRootRobust(tempRoot);
    },
  };
}

export function fingerprintDataFile(storePath: string): { size: number; mtimeMs: number; sha256: string } {
  const buf = fs.readFileSync(storePath);
  return {
    size: buf.length,
    mtimeMs: fs.statSync(storePath).mtimeMs,
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
  };
}

export function netstatListeners(port: number): string[] {
  try {
    const out = execFileSync('netstat', ['-ano'], { encoding: 'utf8' });
    return out.split(/\r?\n/).filter((line) => line.includes(`:${port} `) || line.includes(`:${port}\t`));
  } catch {
    return [];
  }
}

export { projectRoot, liveDataDir };