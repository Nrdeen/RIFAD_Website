import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { REGISTER_ACK_MESSAGE } from '../../server/auth/registerMessages';
import { hashPassword } from '../../server/auth/password';
import { loadStore } from '../../server/domain/marketplace';
import { startServer } from '../../server';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('phase 2 auth hardening, enumeration, sessions, and rate-limit persistence', { timeout: 180_000 }, async () => {
  const tempRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-phase2-http-'));
  const dataDir = path.join(tempRoot, 'data');
  await fs.promises.mkdir(dataDir, { recursive: true });
  await seedAdminStore(dataDir);
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const password = 'Phase2-Secure-Pass1';
  const phoneA = '0592002001';

  let server: Awaited<ReturnType<typeof startServer>> | null = null;
  try {
    server = await startServer({
      config: { registerMaxPerHour: 100 },
      env: {
        NODE_ENV: 'development',
        PORT: String(port),
        DATA_DIR: dataDir,
        STORAGE_BACKEND: 'json',
        RATE_LIMIT_BACKEND: 'json',
        DEMO_ACCOUNTS: 'false',
        AI_ASSISTANT_ENABLED: 'false',
        AI_PROVIDER: 'mock',
        SESSION_SECRET: 'phase2-dev-only-secret-key-32chars',
        TRUST_PROXY: '0',
        BIND_HOST: '127.0.0.1',
        SESSION_INCIDENT_TOOLS: 'true',
        SESSION_INCIDENT_ISOLATED: 'true',
        SESSION_INCIDENT_EXECUTE: 'true',
        SESSION_INCIDENT_EXECUTE_USER_IDS: 'usr_synth_incident_target',
      },
      serveFrontend: false,
    });

    const first = await jsonRequest(
      port,
      '/api/v1/auth/register',
      { name: 'Phase Two Buyer', phone: phoneA, password, role: 'buyer' },
      { Origin: origin }
    );
    assert.equal(first.status, 201);
    const firstJson = JSON.parse(first.body.toString('utf8')) as { user?: { id?: string }; csrfToken?: string };
    const cookieA = cookieHeader(first.headers['set-cookie']);
    const csrfA = firstJson.csrfToken || '';
    assert.ok(cookieA);
    assert.ok(csrfA);

    const duplicate = await jsonRequest(
      port,
      '/api/v1/auth/register',
      { name: 'Someone Else', phone: phoneA, password: 'OtherPass12345', role: 'buyer' },
      { Origin: origin }
    );
    assert.equal(duplicate.status, 202);
    const dupJson = JSON.parse(duplicate.body.toString('utf8')) as { message?: string; error?: string };
    assert.equal(dupJson.message, REGISTER_ACK_MESSAGE);
    assert.equal(dupJson.error, undefined);
    assert.equal(dupJson.message?.includes('مسجل مسبق'), false);

    const phoneB = '0592002002';
    const second = await jsonRequest(
      port,
      '/api/v1/auth/register',
      { name: 'Phase Two Seller', phone: phoneB, password, role: 'seller' },
      { Origin: origin }
    );
    assert.equal(second.status, 201);
    const cookieB = cookieHeader(second.headers['set-cookie']);
    const csrfB = (JSON.parse(second.body.toString('utf8')) as { csrfToken?: string }).csrfToken || '';

    const listingsRes = await rawRequest(port, 'GET', '/api/v1/listings');
    const listings = JSON.parse(listingsRes.body.toString('utf8')) as {
      listings?: Array<{ id: string; status: string }>;
    };
    const published = (listings.listings || []).find((l) => l.status === 'Published');
    assert.ok(published);

    const idor = await jsonRequest(
      port,
      `/api/v1/listings/${published.id}`,
      { title: 'PHASE2-SHOULD-NOT-APPLY' },
      { Origin: origin, Cookie: cookieA, 'x-csrf-token': csrfA },
      'PATCH'
    );
    assert.equal(idor.status, 403);

    const wsPromise = waitWsCloseAfterOpen(port, origin, cookieA, 10_000);
    const relogin = await jsonRequest(
      port,
      '/api/v1/auth/login',
      { phone: phoneA, password },
      { Origin: origin }
    );
    assert.equal(relogin.status, 200);
    const cookieA2 = cookieHeader(relogin.headers['set-cookie']);
    const csrfA2 = (JSON.parse(relogin.body.toString('utf8')) as { csrfToken?: string }).csrfToken || '';

    const pwdChange = await jsonRequest(
      port,
      '/api/v1/auth/change-password',
      { currentPassword: password, newPassword: 'Phase2-New-Secure12' },
      { Origin: origin, Cookie: cookieA2, 'x-csrf-token': csrfA2 }
    );
    assert.equal(pwdChange.status, 200);

    const wsClosed = await wsPromise;
    assert.equal(wsClosed, 4401);

    const adminCookie = await loginAdmin(port, origin);
    const incident = await jsonRequest(
      port,
      '/api/v1/admin/security/session-incident',
      { userId: firstJson.user?.id, dryRun: true },
      { Origin: origin, Cookie: adminCookie.cookie, 'x-csrf-token': adminCookie.csrf }
    );
    assert.equal(incident.status, 200);
    const incidentJson = JSON.parse(incident.body.toString('utf8')) as {
      dryRun?: boolean;
      activeSessionCount?: number;
    };
    assert.equal(incidentJson.dryRun, true);

    const liveBlock = await jsonRequest(
      port,
      '/api/v1/admin/security/session-incident',
      { userId: firstJson.user?.id, dryRun: false },
      { Origin: origin, Cookie: adminCookie.cookie, 'x-csrf-token': adminCookie.csrf }
    );
    assert.equal(liveBlock.status, 403);

    const synthLogin = await jsonRequest(
      port,
      '/api/v1/auth/login',
      { phone: '0593100199', password: 'Synth-Incident-P12' },
      { Origin: origin }
    );
    assert.equal(synthLogin.status, 200);
    const synthUserId = 'usr_synth_incident_target';
  const synthCookie = cookieHeader(synthLogin.headers['set-cookie']);
    const synthWs = waitWsCloseAfterOpen(port, origin, synthCookie, 10_000);
    const prefixOnlyBlock = await jsonRequest(
      port,
      '/api/v1/admin/security/session-incident',
      { userId: 'usr_synth_not_allowlisted', dryRun: false },
      { Origin: origin, Cookie: adminCookie.cookie, 'x-csrf-token': adminCookie.csrf }
    );
    assert.equal(prefixOnlyBlock.status, 403);
    const synthExecute = await jsonRequest(
      port,
      '/api/v1/admin/security/session-incident',
      { userId: synthUserId, dryRun: false },
      { Origin: origin, Cookie: adminCookie.cookie, 'x-csrf-token': adminCookie.csrf }
    );
    assert.equal(synthExecute.status, 200);
    const synthWsClosed = await synthWs;
    assert.equal(synthWsClosed, 4401);

    const rateFile = path.join(dataDir, 'rate-limit-buckets.json');
    assert.ok(fs.existsSync(rateFile));

    const googleMock = await jsonRequest(
      port,
      '/api/v1/auth/google',
      { credential: 'invalid-token', mode: 'login' },
      { Origin: origin, Cookie: cookieB, 'x-csrf-token': csrfB }
    );
    assert.ok(googleMock.status === 401 || googleMock.status === 503);
  } finally {
    await server?.close();
    await fs.promises.rm(tempRoot, { recursive: true, force: true });
  }
});

async function seedAdminStore(dataDir: string): Promise<void> {
  const paths = {
    dataDir,
    storePath: path.join(dataDir, 'store.json'),
    uploadsDir: path.join(dataDir, 'uploads'),
  };
  const store = loadStore(paths);
  const adminId = 'usr_phase2_admin';
  const adminPhone = '0592002990';
  if (!store.users.some((u) => u.id === adminId)) {
    store.users.push({
      id: adminId,
      phone: adminPhone,
      email: 'phase2-admin@example.invalid',
      name: 'Phase2 Admin',
      role: 'admin',
      status: 'active',
      createdAt: new Date().toISOString(),
      phoneVerifiedAt: new Date().toISOString(),
    });
    store.credentials.push({
      userId: adminId,
      passwordHash: await hashPassword('Phase2-Admin-Pass12'),
      updatedAt: new Date().toISOString(),
    });
    fs.writeFileSync(paths.storePath, JSON.stringify(store, null, 2), 'utf8');
    fs.writeFileSync(
      path.join(dataDir, 'admin-enterprise-security.json'),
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
  const synthId = 'usr_synth_incident_target';
  const synthPrefixOnly = 'usr_synth_not_allowlisted';
  if (!store.users.some((u) => u.id === synthPrefixOnly)) {
    store.users.push({
      id: synthPrefixOnly,
      phone: '0593100188',
      name: 'Prefix Only Synth',
      role: 'buyer',
      status: 'active',
      createdAt: new Date().toISOString(),
      phoneVerifiedAt: new Date().toISOString(),
    });
    store.credentials.push({
      userId: synthPrefixOnly,
      passwordHash: await hashPassword('Synth-NotList-P12'),
      updatedAt: new Date().toISOString(),
    });
  }
  if (!store.users.some((u) => u.id === synthId)) {
    store.users.push({
      id: synthId,
      phone: '0593100199',
      name: 'Incident Harness User',
      role: 'buyer',
      status: 'active',
      createdAt: new Date().toISOString(),
      phoneVerifiedAt: new Date().toISOString(),
    });
    store.credentials.push({
      userId: synthId,
      passwordHash: await hashPassword('Synth-Incident-P12'),
      updatedAt: new Date().toISOString(),
    });
    fs.writeFileSync(paths.storePath, JSON.stringify(store, null, 2), 'utf8');
  }
}

async function loginAdmin(
  port: number,
  origin: string
): Promise<{ cookie: string; csrf: string }> {
  const login = await jsonRequest(
    port,
    '/api/v1/auth/login',
    { phone: '0592002990', password: 'Phase2-Admin-Pass12' },
    { Origin: origin }
  );
  assert.equal(login.status, 200);
  const json = JSON.parse(login.body.toString('utf8')) as { csrfToken?: string };
  return { cookie: cookieHeader(login.headers['set-cookie']), csrf: json.csrfToken || '' };
}

function waitWsCloseAfterOpen(port: number, origin: string, cookie: string, timeoutMs: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, {
      headers: { Origin: origin, Cookie: cookie, Host: `127.0.0.1:${port}` },
    });
    const timer = setTimeout(() => {
      ws.terminate();
      reject(new Error('websocket close timeout'));
    }, timeoutMs);
    ws.on('open', () => {});
    ws.on('close', (code) => {
      clearTimeout(timer);
      resolve(code);
    });
    ws.on('error', () => {});
  });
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
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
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