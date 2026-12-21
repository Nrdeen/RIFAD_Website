import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import type { MediaAsset } from '../../server/media';
import { startServer } from '../../server';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('phase 1 dev server blocks private files and keeps existing controls', { timeout: 180_000 }, async () => {
  const tempRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-phase1-http-'));
  const dataDir = path.join(tempRoot, 'data');
  const canary = `PHASE1_CANARY_${Math.random().toString(16).slice(2)}`;
  const canaryPath = path.join(tempRoot, 'canary.txt');
  await fs.promises.writeFile(canaryPath, canary, 'utf8');
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  let server: Awaited<ReturnType<typeof startServer>> | null = null;
  try {
    server = await startServer({
      env: {
        NODE_ENV: 'development',
        PORT: String(port),
        DATA_DIR: dataDir,
        STORAGE_BACKEND: 'json',
        DEMO_ACCOUNTS: 'false',
        AI_ASSISTANT_ENABLED: 'false',
        AI_PROVIDER: 'mock',
        SESSION_SECRET: 'phase1-dev-only-secret',
        TRUST_PROXY: '0',
        BIND_HOST: '127.0.0.1',
      },
      serveFrontend: true,
    });

    const address = server.httpServer.address();
    assert.equal(typeof address === 'object' && address ? address.address : '', '127.0.0.1');
    assert.equal(await canConnect('127.0.0.1', port), true);
    const listeners = netstatListeners(port);
    assert.ok(listeners.some((line) => line.includes('127.0.0.1')));
    assert.equal(listeners.some((line) => line.includes('0.0.0.0') || line.includes('[::]')), false);

    const storeFsUrl = '/@fs/' + path.join(projectRoot, 'data', 'store.json').replace(/\\/g, '/');
    const canaryFsUrl = '/@fs/' + canaryPath.replace(/\\/g, '/');
    const blockedPaths = [
      '/data/store.json',
      '/data/inquiries.json',
      '/data/newsletter-subscribers.json',
      '/data/ai-conversations.json',
      '/DATA/Store.JSON',
      '/data%2fstore.json',
      '/data%252fstore.json',
      '/%64ata/store.json',
      '/src/../data/store.json',
      '/src/%2e%2e/server.ts',
      '/%2e%2e/data/store.json',
      '/%252e%252e/data/store.json',
      '/server.ts',
      '/server/config.ts',
      '/package.json',
      '/package-lock.json',
      '/.env',
      '/.env.local',
      '/.git/HEAD',
      '/docs/audit/01_SECURITY_AUDIT_REPORT_AR.md',
      '/docs/audit/02_API_SECURITY_MATRIX.md',
      '/finalproje/package.json',
      '/finalproje/server.ts',
      '/_marai_admin_design/package.json',
      '/data/backups/',
      '/data/uploads/',
      '/uploads/phase1.txt',
      '/logs/phase1.log',
      '/mirbah-demo-results.json',
      '/scripts/seed-mirbah-demo-accounts.mjs',
      storeFsUrl,
      canaryFsUrl,
      '/@fs/' + encodeURIComponent(canaryPath.replace(/\\/g, '/')),
      '/%40fs/' + encodeURIComponent(path.join(projectRoot, 'server.ts').replace(/\\/g, '/')),
    ];
    for (const reqPath of blockedPaths) {
      for (const method of ['GET', 'HEAD'] as const) {
        const res = await rawRequest(port, method, reqPath);
        assertNotExposed(res, canary);
      }
    }

    const home = await rawRequest(port, 'GET', '/');
    assert.equal(home.status, 200);
    assert.match(home.body.toString('utf8'), /<div id="root">/);
    const moduleRes = await rawRequest(port, 'GET', '/src/main.tsx');
    assert.equal(moduleRes.status, 200);
    assert.match(moduleRes.body.toString('utf8'), /createRoot|I18nProvider/);
    const css = await rawRequest(port, 'GET', '/src/index.css');
    assert.equal(css.status, 200);
    assert.ok(css.body.length > 20);
    const publicCss = await rawRequest(port, 'GET', '/assets/aistudio/style_cc72e555.css');
    assert.equal(publicCss.status, 200);
    assert.match(String(publicCss.headers['content-type'] || ''), /css/);
    const image = await rawRequest(port, 'GET', '/assets/brand/favicon-32.png');
    assert.equal(image.status, 200);
    assert.match(String(image.headers['content-type'] || ''), /^image\//);
    assert.ok(image.body.length > 100);
    const theme = await rawRequest(port, 'GET', '/theme-init.js');
    assert.equal(theme.status, 200);
    const hmr = await rawRequest(port, 'GET', '/@vite/client');
    assert.equal(hmr.status, 200);
    assert.match(hmr.body.toString('utf8'), /hmr|import\.meta\.hot/i);

    const badHost = await rawRequest(port, 'GET', '/', { Host: 'evil.example' });
    assert.equal(badHost.status, 403);
    assert.equal(badHost.body.toString('utf8').includes('<div id="root">'), false);

    const forwarded = await rawRequest(port, 'GET', '/api/v1/auth/google/callback', {
      Host: `127.0.0.1:${port}`,
      'X-Forwarded-Host': 'evil.example',
      'X-Forwarded-Proto': 'https',
      'X-Forwarded-For': '203.0.113.10',
    });
    const forwardedBody = forwarded.body.toString('utf8');
    assert.equal(forwardedBody.includes('evil.example'), false);
    assert.match(forwardedBody, new RegExp(`data-origin="${origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));

    const missingApi = await rawRequest(port, 'GET', '/api/v1/does-not-exist');
    assert.equal(missingApi.status, 404);
    assert.match(String(missingApi.headers['content-type'] || ''), /json/);
    assert.equal(missingApi.body.toString('utf8').includes('<div id="root">'), false);

    const adminAnon = await rawRequest(port, 'GET', '/api/v1/admin/users');
    assert.equal(adminAnon.status, 401);
    const loginNoOrigin = await jsonRequest(port, '/api/v1/auth/login', { phone: '0591001001', password: 'Phase1-Guard-Pass' });
    assert.equal(loginNoOrigin.status, 403);
    const loginEvil = await jsonRequest(
      port,
      '/api/v1/auth/login',
      { phone: '0591001001', password: 'Phase1-Guard-Pass' },
      { Origin: 'http://evil.example' }
    );
    assert.equal(loginEvil.status, 403);

    const registered = await jsonRequest(
      port,
      '/api/v1/auth/register',
      {
        name: 'Phase One Buyer',
        phone: '0591001001',
        email: 'phase1-buyer@example.invalid',
        password: 'Phase1-Guard-Pass',
        role: 'admin',
      },
      { Origin: origin }
    );
    assert.equal(registered.status, 201);
    const registeredJson = JSON.parse(registered.body.toString('utf8')) as {
      user?: { role?: string };
      csrfToken?: string;
    };
    assert.equal(registeredJson.user?.role, 'buyer');
    const cookie = cookieHeader(registered.headers['set-cookie']);
    assert.ok(cookie.startsWith('sid='));
    const csrf = registeredJson.csrfToken || '';
    assert.ok(csrf);

    const adminBuyer = await rawRequest(port, 'GET', '/api/v1/admin/users', { Cookie: cookie });
    assert.equal(adminBuyer.status, 403);

    const readNoCsrf = await jsonRequest(port, '/api/v1/notifications/read-all', {}, { Origin: origin, Cookie: cookie });
    assert.equal(readNoCsrf.status, 403);
    const readCsrf = await jsonRequest(
      port,
      '/api/v1/notifications/read-all',
      {},
      { Origin: origin, Cookie: cookie, 'x-csrf-token': csrf }
    );
    assert.equal(readCsrf.status, 200);

    const listingsRes = await rawRequest(port, 'GET', '/api/v1/listings');
    assert.equal(listingsRes.status, 200);
    const listingsJson = JSON.parse(listingsRes.body.toString('utf8')) as {
      listings?: Array<{ id: string; status: string; title: string }>;
    };
    const published = (listingsJson.listings || []).find((item) => item.status === 'Published');
    assert.ok(published);
    const canaryTitle = 'PHASE1-SHOULD-NOT-APPLY';
    const patch = await jsonRequest(
      port,
      `/api/v1/listings/${published.id}`,
      { title: canaryTitle },
      { Origin: origin, Cookie: cookie, 'x-csrf-token': csrf },
      'PATCH'
    );
    assert.equal(patch.status, 403);
    const after = await rawRequest(port, 'GET', `/api/v1/listings/${published.id}`);
    const afterJson = JSON.parse(after.body.toString('utf8')) as { listing?: { title?: string; status?: string } };
    assert.notEqual(afterJson.listing?.title, canaryTitle);
    assert.equal(afterJson.listing?.status, 'Published');

    const pending = await rawRequest(port, 'GET', '/api/v1/listings?status=Pending');
    const pendingJson = JSON.parse(pending.body.toString('utf8')) as { listings?: Array<{ status: string }> };
    assert.ok((pendingJson.listings || []).every((item) => item.status === 'Published'));

    const bootstrap = await rawRequest(port, 'GET', '/api/v1/bootstrap');
    const bootstrapJson = JSON.parse(bootstrap.body.toString('utf8')) as { sellers?: Array<Record<string, unknown>> };
    for (const seller of bootstrapJson.sellers || []) {
      for (const key of ['phone', 'whatsapp', 'email']) {
        assert.equal(Object.prototype.hasOwnProperty.call(seller, key), false);
      }
    }

    const publicBody = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    const receiptBody = Buffer.from(`PHASE1_RECEIPT_${canary}`);
    const publicName = 'med_a1b2c3d4e5.png';
    const receiptName = 'med_f6e5d4c3b2.pdf';
    const uploadsDir = path.join(dataDir, 'uploads');
    await fs.promises.mkdir(uploadsDir, { recursive: true });
    await fs.promises.writeFile(path.join(uploadsDir, publicName), publicBody);
    await fs.promises.writeFile(path.join(uploadsDir, receiptName), receiptBody);
    const publicAsset: MediaAsset = {
      id: 'med_phase1_public',
      filename: publicName,
      objectKey: publicName,
      url: '/api/v1/media/med_phase1_public',
      kind: 'image',
      mimeType: 'image/png',
      sizeBytes: publicBody.length,
      originalName: publicName,
      uploaderId: 'usr_seller_1',
      listingId: published.id,
      createdAt: new Date().toISOString(),
      storageProvider: 'local',
    };
    const receiptAsset: MediaAsset = {
      id: 'med_phase1_receipt',
      filename: receiptName,
      objectKey: receiptName,
      url: '/api/v1/media/med_phase1_receipt',
      kind: 'receipt',
      mimeType: 'application/pdf',
      sizeBytes: receiptBody.length,
      originalName: receiptName,
      uploaderId: 'usr_seller_1',
      listingId: null,
      createdAt: new Date().toISOString(),
      storageProvider: 'local',
    };
    await server.repository.insertMediaAsset(publicAsset);
    await server.repository.insertMediaAsset(receiptAsset);
    const publicMedia = await rawRequest(port, 'GET', '/api/v1/media/med_phase1_public');
    assert.equal(publicMedia.status, 200);
    assert.equal(publicMedia.body.equals(publicBody), true);
    const rawUpload = await rawRequest(port, 'GET', `/data/uploads/${publicName}`);
    assertNotExposed(rawUpload, publicBody.toString('utf8'));
    const receipt = await rawRequest(port, 'GET', '/api/v1/media/med_phase1_receipt');
    assert.equal(receipt.status, 404);
    assert.equal(receipt.body.toString('utf8').includes('PHASE1_RECEIPT_'), false);
    const receiptFs = await rawRequest(
      port,
      'GET',
      '/@fs/' + path.join(uploadsDir, receiptName).replace(/\\/g, '/')
    );
    assertNotExposed(receiptFs, 'PHASE1_RECEIPT_');

    const wsStatus = await wsStatusCode(port);
    assert.equal(wsStatus, 403);
  } finally {
    if (server) await server.close();
    await fs.promises.rm(tempRoot, { recursive: true, force: true });
  }
});

function assertNotExposed(
  res: { status: number; body: Buffer },
  canary?: string
): void {
  if (res.status === 200) {
    throw new Error(`blocked path returned 200 (${res.body.length} bytes)`);
  }
  if (res.status !== 403 && res.status !== 404) {
    throw new Error(`blocked path returned ${res.status}`);
  }
  const text = res.body.toString('utf8');
  if (text.includes('<div id="root">') || /<!doctype html/i.test(text)) {
    throw new Error('blocked path returned SPA HTML');
  }
  if (canary && text.includes(canary)) {
    throw new Error('blocked path returned canary bytes');
  }
}

function rawRequest(
  port: number,
  method: string,
  reqPath: string,
  headers: Record<string, string> = {}
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers: { ...headers, Host: headers.Host || `127.0.0.1:${port}` },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size <= 200_000) chunks.push(chunk);
        });
        res.on('end', () => resolve({ status: res.statusCode || 0, headers: res.headers, body: Buffer.concat(chunks) }));
      }
    );
    req.on('error', reject);
    req.end();
  });
}

function jsonRequest(
  port: number,
  reqPath: string,
  payload: unknown,
  headers: Record<string, string> = {},
  method = 'POST'
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  const body = JSON.stringify(payload);
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers: {
          ...headers,
          Host: headers.Host || `127.0.0.1:${port}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body).toString(),
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => resolve({ status: res.statusCode || 0, headers: res.headers, body: Buffer.concat(chunks) }));
      }
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function cookieHeader(setCookie: string | string[] | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const sid = list.find((item) => item.startsWith('sid='));
  return sid ? sid.split(';')[0] : '';
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

function netstatListeners(port: number): string[] {
  const output = execFileSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8' });
  const locals: string[] = [];
  for (const line of output.split(/\r?\n/)) {
    const parts = line.trim().split(/\s+/);
    if (parts[0] !== 'TCP' || !parts.includes('LISTENING')) continue;
    const local = parts[1] || '';
    if (local.endsWith(`:${port}`)) locals.push(local);
  }
  return locals;
}

function canConnect(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, 400);
    socket.once('connect', () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
}

function wsStatusCode(port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, {
      headers: { Origin: 'http://evil.example', Host: `127.0.0.1:${port}` },
    });
    const timer = setTimeout(() => {
      ws.terminate();
      reject(new Error('websocket timed out'));
    }, 5_000);
    ws.on('unexpected-response', (_req, res) => {
      clearTimeout(timer);
      res.resume();
      resolve(res.statusCode || 0);
    });
    ws.on('open', () => {
      clearTimeout(timer);
      ws.close();
      resolve(101);
    });
    ws.on('error', () => {
      // unexpected-response also emits error; status is captured above
    });
  });
}
