import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { resolveTrustedRequestOrigin } from '../../server/auth/requestOrigin';
import { loadConfig } from '../../server/config';
import { isBlockedDirectRequest } from '../../server/httpGuard';
import {
  assertProductionBuild,
  mountProductionFrontend,
  startServer,
} from '../../server';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SECRET = 'phase1-session-secret-32-characters-min';

function prodBase(extra: Record<string, string | undefined> = {}): Record<string, string | undefined> {
  return {
    NODE_ENV: 'production',
    STORAGE_BACKEND: 'postgres',
    DATABASE_URL: 'postgresql://phase1@127.0.0.1:1/phase1',
    SESSION_SECRET: SECRET,
    APP_URL: 'https://phase1.example',
    ALLOWED_ORIGINS: 'https://phase1.example',
    DEMO_ACCOUNTS: 'false',
    PORT: '3991',
    AI_ASSISTANT_ENABLED: 'false',
    RATE_LIMIT_BACKEND: 'postgres',
    MEDIA_STORAGE_PROVIDER: 's3',
    MEDIA_BUCKET: 'phase1-bucket',
    MEDIA_ACCESS_KEY_ID: 'phase1-key',
    MEDIA_SECRET_ACCESS_KEY: 'phase1-secret',
    MEDIA_REGION: 'eu-west-1',
    ...extra,
  };
}

test('phase 1 path guard blocks private files and keeps frontend paths', () => {
  const blocked = [
    '/data/store.json',
    '/DATA/Store.JSON',
    '/data%2fstore.json',
    '/data%252fstore.json',
    '/%64ata/store.json',
    '/src/../data/store.json',
    '/src/%2e%2e/data/store.json',
    '/%2e%2e/data/store.json',
    '/%252e%252e/%2564ata/store.json',
    '/server.ts',
    '/server/config.ts',
    '/package.json',
    '/package-lock.json',
    '/.env',
    '/.env.local',
    '/.git/config',
    '/docs/audit/01_SECURITY_AUDIT_REPORT_AR.md',
    '/finalproje/package.json',
    '/_marai_admin_design/index.html',
    '/data/backups/store.json',
    '/data/uploads/secret.png',
    '/uploads/secret.png',
    '/logs/app.log',
    '/mirbah-demo-results.json',
    '/scripts/seed-mirbah-demo-accounts.mjs',
    '/@fs/C:/secret/data/store.json',
    '/@fs/' + encodeURIComponent('C:/secret/.env'),
    '/%40fs/C:/secret/server.ts',
  ];
  for (const url of blocked) {
    assert.equal(isBlockedDirectRequest(url), true, url);
  }
  const allowed = [
    '/',
    '/src/main.tsx',
    '/src/index.css',
    '/src/App.tsx',
    '/@vite/client',
    '/@react-refresh',
    '/theme-init.js',
    '/assets/brand/rifad-official-logo-128.png',
    '/assets/aistudio/style_cc72e555.css',
    '/about',
    '/listings',
    '/api/v1/media/med_public',
    '/api/v1/health',
  ];
  for (const url of allowed) {
    assert.equal(isBlockedDirectRequest(url), false, url);
  }
});

test('phase 1 resolveTrustedRequestOrigin allows only trusted origins', () => {
  const allowed = ['http://127.0.0.1:3210', 'http://localhost:3210'];
  const base = {
    socketEncrypted: false,
    trustProxy: false,
    allowedOrigins: allowed,
    appOrigin: null as string | null,
  };
  assert.equal(
    resolveTrustedRequestOrigin({
      ...base,
      originHeader: 'http://127.0.0.1:3210',
      hostHeader: 'evil.example',
      forwardedHost: 'evil.example',
      forwardedProto: 'https',
    }),
    'http://127.0.0.1:3210'
  );
  assert.equal(
    resolveTrustedRequestOrigin({
      ...base,
      originHeader: 'http://evil.example',
      hostHeader: '127.0.0.1:3210',
      forwardedHost: 'evil.example',
      forwardedProto: 'https',
    }),
    'http://127.0.0.1:3210'
  );
  assert.equal(
    resolveTrustedRequestOrigin({
      ...base,
      originHeader: null,
      hostHeader: 'evil.example',
      forwardedHost: 'evil.example',
      forwardedProto: 'https',
    }),
    'http://127.0.0.1:3210'
  );
  assert.equal(
    resolveTrustedRequestOrigin({
      ...base,
      trustProxy: true,
      appOrigin: 'https://phase1.example',
      allowedOrigins: ['https://phase1.example'],
      originHeader: null,
      hostHeader: '127.0.0.1:80',
      forwardedHost: 'phase1.example',
      forwardedProto: 'https',
      socketEncrypted: false,
    }),
    'https://phase1.example'
  );
  assert.equal(
    resolveTrustedRequestOrigin({
      ...base,
      trustProxy: true,
      appOrigin: 'https://phase1.example',
      allowedOrigins: ['https://phase1.example'],
      originHeader: null,
      hostHeader: 'phase1.example',
      forwardedHost: 'evil.example',
      forwardedProto: 'https',
    }),
    'https://phase1.example'
  );
});

test('phase 1 dev config stays on loopback JSON and production gates fail closed', () => {
  const dev = loadConfig({ NODE_ENV: 'development', PORT: '3210', DEMO_ACCOUNTS: 'false' });
  assert.equal(dev.listenHost, '127.0.0.1');
  assert.equal(dev.storageBackend, 'json');
  assert.equal(dev.demoAccounts, false);
  assert.equal(dev.isProd, false);

  assert.throws(() => loadConfig({ NODE_ENV: 'development', BIND_HOST: '0.0.0.0' }), /127\.0\.0\.1/);
  assert.throws(() => loadConfig(prodBase({ STORAGE_BACKEND: 'json' })), /JSON storage/);
  const missingBackend = prodBase();
  delete missingBackend.STORAGE_BACKEND;
  assert.throws(() => loadConfig(missingBackend), /default to JSON/);
  assert.throws(() => loadConfig(prodBase({ DEMO_ACCOUNTS: 'true' })), /DEMO_ACCOUNTS/);
  assert.throws(
    () => loadConfig(prodBase({ ALLOWED_ORIGINS: 'https://*.phase1.example' })),
    /Wildcards are rejected/
  );
  assert.throws(
    () => loadConfig(prodBase({ APP_URL: 'http://phase1.example', ALLOWED_ORIGINS: '' })),
    /HTTPS/
  );
  const missingSecret = prodBase();
  delete missingSecret.SESSION_SECRET;
  assert.throws(() => loadConfig(missingSecret), /SESSION_SECRET/);
  assert.throws(
    () => loadConfig(prodBase({ APP_URL: '', ALLOWED_ORIGINS: '' })),
    /ALLOWED_ORIGINS or APP_URL/
  );
  assert.throws(() => loadConfig(prodBase({ BIND_HOST: '0.0.0.0' })), /127\.0\.0\.1/);
  assert.throws(
    () => loadConfig(prodBase({ MEDIA_STORAGE_PROVIDER: 'local', RATE_LIMIT_BACKEND: 'postgres' })),
    /local disk media/
  );

  const ready = loadConfig(prodBase());
  assert.equal(ready.storageBackend, 'postgres');
  assert.equal(ready.appOrigin, 'https://phase1.example');
  assert.equal(ready.demoAccounts, false);
  assert.equal(ready.listenHost, '127.0.0.1');
});

test('phase 1 startup scripts do not use a Unix-only NODE_ENV prefix or print demo passwords', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8')) as {
    scripts: { start: string; test: string };
  };
  assert.equal(pkg.scripts.start, 'tsx scripts/start-production.ts');
  assert.equal(pkg.scripts.start.includes('NODE_ENV='), false);
  assert.match(pkg.scripts.test, /tests\/unit\/\*\.test\.ts/);
  assert.match(pkg.scripts.test, /tests\/integration\/\*\.test\.ts/);

  const serverSource = fs.readFileSync(path.join(projectRoot, 'server.ts'), 'utf8');
  const viteSource = fs.readFileSync(path.join(projectRoot, 'vite.config.ts'), 'utf8');
  assert.equal(serverSource.includes('one-time password'), false);
  assert.equal(serverSource.includes('allowedHosts: true'), false);
  assert.equal(serverSource.includes("listen(config.port, '0.0.0.0'"), false);
  assert.equal(viteSource.includes('allowedHosts: true'), false);
  assert.equal(viteSource.includes("host: '127.0.0.1'"), true);
});

test('phase 1 production static branch does not serve private paths or API as the SPA', async () => {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-phase1-dist-'));
  const dist = path.join(root, 'dist');
  await fs.promises.mkdir(path.join(dist, 'assets'), { recursive: true });
  await fs.promises.writeFile(path.join(dist, 'index.html'), '<!doctype html><div id="root">SPA</div>', 'utf8');
  await fs.promises.writeFile(path.join(dist, 'assets', 'app.js'), 'window.PHASE1_ASSET=1', 'utf8');
  await fs.promises.writeFile(path.join(dist, '.env'), 'PHASE1_DIST_ENV_CANARY', 'utf8');

  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    if (!isBlockedDirectRequest(req.originalUrl || req.url)) return next();
    res.status(404).type('text/plain').send('Not found');
  });
  mountProductionFrontend(app, dist);
  const server = http.createServer(app);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  try {
    const home = await textRequest(port, 'GET', '/about');
    assert.equal(home.status, 200);
    assert.match(home.body, /<div id="root">/);
    const asset = await textRequest(port, 'GET', '/assets/app.js');
    assert.equal(asset.status, 200);
    assert.match(asset.body, /PHASE1_ASSET/);
    const store = await textRequest(port, 'GET', '/data/store.json');
    assert.notEqual(store.status, 200);
    assert.equal(store.body.includes('<div id="root">'), false);
    const api = await textRequest(port, 'GET', '/api/v1/health');
    assert.equal(api.status, 404);
    assert.equal(api.body.includes('<div id="root">'), false);
    assert.match(api.body, /not_found/);
    const env = await textRequest(port, 'GET', '/.env');
    assert.notEqual(env.status, 200);
    assert.equal(env.body.includes('PHASE1_DIST_ENV_CANARY'), false);
    const head = await textRequest(port, 'HEAD', '/server.ts');
    assert.notEqual(head.status, 200);
  } finally {
    server.close();
    await fs.promises.rm(root, { recursive: true, force: true });
  }
});

test('phase 1 missing production build fails before opening storage', async () => {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-phase1-nobuild-'));
  const dataDir = path.join(root, 'data');
  const dist = path.join(root, 'dist');
  await fs.promises.mkdir(dist, { recursive: true });
  try {
    await assert.rejects(
      () =>
        startServer({
          env: prodBase({ DATA_DIR: dataDir, PORT: '0' }),
          distPath: dist,
          serveFrontend: true,
        }),
      /frontend build is missing/
    );
    assert.equal(fs.existsSync(path.join(dataDir, 'store.json')), false);
    assert.throws(() => assertProductionBuild(dist), /frontend build is missing/);
  } finally {
    await fs.promises.rm(root, { recursive: true, force: true });
  }
});

test('phase 1 production without a reachable Postgres is rejected and does not create JSON', async () => {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-phase1-nopg-'));
  const dataDir = path.join(root, 'data');
  try {
    let rejected = false;
    try {
      await startServer({
        env: prodBase({
          DATA_DIR: dataDir,
          PORT: '0',
          PG_CONNECT_TIMEOUT_MS: '500',
        }),
        serveFrontend: false,
      });
    } catch (err) {
      rejected = true;
      const message = err instanceof Error ? err.message : '';
      assert.equal(message.includes(SECRET), false);
      assert.equal(/postgres(?:ql)?:\/\//i.test(message), false);
    }
    assert.equal(rejected, true);
    assert.equal(fs.existsSync(path.join(dataDir, 'store.json')), false);
  } finally {
    await fs.promises.rm(root, { recursive: true, force: true });
  }
});

test('phase 1 demo startup does not log passwords and does not replace an existing hash', async () => {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-phase1-demo-'));
  const dataDir = path.join(root, 'data');
  const logs: string[] = [];
  const original = console.log;
  console.log = (...args: unknown[]) => {
    logs.push(args.map((item) => String(item)).join(' '));
  };
  let server: Awaited<ReturnType<typeof startServer>> | null = null;
  try {
    const port = await freePort();
    server = await startServer({
      env: {
        NODE_ENV: 'development',
        PORT: String(port),
        DATA_DIR: dataDir,
        STORAGE_BACKEND: 'json',
        DEMO_ACCOUNTS: 'true',
        AI_ASSISTANT_ENABLED: 'false',
        AI_PROVIDER: 'mock',
        SESSION_SECRET: 'phase1-dev-only-secret',
        TRUST_PROXY: '0',
      },
      serveFrontend: false,
    });
    const raw = fs.readFileSync(path.join(dataDir, 'store.json'), 'utf8');
    const parsed = JSON.parse(raw) as { credentials?: Array<{ userId: string; passwordHash: string }> };
    const first = (parsed.credentials || []).find((row) => row.userId === 'usr_seller_1');
    if (!first || !first.passwordHash.startsWith('$argon2')) {
      throw new Error('demo credential was not created');
    }
    const hash = first.passwordHash;
    await server.close();
    server = null;
    console.log = original;
    const port2 = await freePort();
    console.log = (...args: unknown[]) => {
      logs.push(args.map((item) => String(item)).join(' '));
    };
    server = await startServer({
      env: {
        NODE_ENV: 'development',
        PORT: String(port2),
        DATA_DIR: dataDir,
        STORAGE_BACKEND: 'json',
        DEMO_ACCOUNTS: 'true',
        AI_ASSISTANT_ENABLED: 'false',
        AI_PROVIDER: 'mock',
        SESSION_SECRET: 'phase1-dev-only-secret',
        TRUST_PROXY: '0',
      },
      serveFrontend: false,
    });
    const again = JSON.parse(fs.readFileSync(path.join(dataDir, 'store.json'), 'utf8')) as {
      credentials?: Array<{ userId: string; passwordHash: string }>;
    };
    const second = (again.credentials || []).find((row) => row.userId === 'usr_seller_1');
    assert.equal(second?.passwordHash, hash);
    assert.equal(logs.some((line) => /one-time password/i.test(line)), false);
    assert.equal(logs.some((line) => /password\s*:/i.test(line)), false);
    assert.equal(raw.includes(hash) && hash.length > 20, true);
  } finally {
    console.log = original;
    if (server) await server.close();
    await fs.promises.rm(root, { recursive: true, force: true });
  }
});

test('phase 1 npm start entry rejects JSON production config without logging secrets', async () => {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-phase1-start-'));
  const marker = 'phase1-do-not-log-this-secret-value';
  const child = spawn(process.execPath, [path.join(projectRoot, 'node_modules/tsx/dist/cli.mjs'), 'scripts/start-production.ts'], {
    cwd: projectRoot,
    windowsHide: true,
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      TEMP: process.env.TEMP,
      TMP: process.env.TMP,
      PATHEXT: process.env.PATHEXT,
      COMSPEC: process.env.COMSPEC,
      NODE_ENV: 'production',
      STORAGE_BACKEND: 'json',
      SESSION_SECRET: marker,
      APP_URL: 'https://phase1.example',
      ALLOWED_ORIGINS: 'https://phase1.example',
      DATA_DIR: root,
      PORT: '3977',
      DEMO_ACCOUNTS: 'false',
      AI_ASSISTANT_ENABLED: 'false',
      PG_CONNECT_TIMEOUT_MS: '500',
    },
  });
  let output = '';
  child.stdout?.on('data', (chunk) => {
    output += String(chunk);
  });
  child.stderr?.on('data', (chunk) => {
    output += String(chunk);
  });
  const timer = setTimeout(() => child.kill(), 25_000);
  const code = await new Promise<number | null>((resolve) => {
    child.once('exit', (status) => resolve(status));
  });
  clearTimeout(timer);
  assert.equal(code, 1);
  assert.equal(output.includes(marker), false);
  assert.equal(/postgres(?:ql)?:\/\//i.test(output), false);
  assert.match(output, /JSON|postgres/i);
  assert.equal(fs.existsSync(path.join(root, 'store.json')), false);
  await fs.promises.rm(root, { recursive: true, force: true });
});

function textRequest(port: number, method: string, reqPath: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port, path: reqPath, method }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () =>
        resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks).toString('utf8') })
      );
    });
    req.on('error', reject);
    req.end();
  });
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = netCreate();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

function netCreate(): http.Server {
  return http.createServer();
}
