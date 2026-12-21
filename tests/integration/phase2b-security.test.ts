import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { test } from 'node:test';
import WebSocket from 'ws';
import type { VerifiedGoogleClaims } from '../../server/auth/google';
import { GoogleAuthError } from '../../server/auth/google';
import {
  fingerprintDataFile,
  liveDataDir,
  startIsolatedMirbah,
} from '../helpers/isolatedMirbahHarness';

test('phase 2b isolated harness, admin authz, OAuth mock, ws multi-client, rate store', { timeout: 240_000 }, async () => {
  const liveStore = path.join(liveDataDir, 'store.json');
  const beforeLive = fs.existsSync(liveStore) ? fingerprintDataFile(liveStore) : null;

  const googleMockVerifier = async (params: { idToken: string }) => {
    if (params.idToken === 'mock-valid-token') {
      return {
        sub: 'google-sub-phase2b',
        email: 'phase2b-oauth@example.invalid',
        emailVerified: true,
        name: 'OAuth Mock User',
      } satisfies VerifiedGoogleClaims;
    }
    throw new GoogleAuthError(401, 'رمز التحقق من Google غير صالح', 'invalid_google_token');
  };

  const isolated = await startIsolatedMirbah({
    serveFrontend: false,
    env: {
      GOOGLE_CLIENT_ID: 'mock-client-id.apps.googleusercontent.com',
      SESSION_INCIDENT_EXECUTE: 'true',
    },
    startServerOpts: { verifyGoogleIdToken: googleMockVerifier },
  });

  try {
    const { port, origin, dataDir, baseUrl } = isolated;
    assert.ok(baseUrl.includes(String(port)));

    const adminLogin = await postJson(port, '/api/v1/auth/login', {
      phone: '0593100100',
      password: 'Synth-Admin-Pass12',
    }, origin);
    assert.equal(adminLogin.status, 200);
    const adminCookie = cookiePair(adminLogin.headers);
    const adminCsrf = JSON.parse(adminLogin.body.toString('utf8')).csrfToken as string;

    const buyerLogin = await postJson(port, '/api/v1/auth/login', {
      phone: '0593100199',
      password: 'Synth-Incident-P12',
    }, origin);
    assert.equal(buyerLogin.status, 200);
    const buyerCookie = cookiePair(buyerLogin.headers);
    const buyerCsrf = JSON.parse(buyerLogin.body.toString('utf8')).csrfToken as string;

    const adminOnly = await getPathAuth(
      port,
      '/api/v1/admin/security/session-summary',
      origin,
      buyerCookie
    );
    assert.equal(adminOnly, 403);

    const sockets: WebSocket[] = [];
    for (let i = 0; i < 2; i++) {
      sockets.push(await openWs(port, origin, buyerCookie));
    }
    sockets.forEach((s) => s.close());

    const googleBad = await postJson(
      port,
      '/api/v1/auth/google',
      { credential: 'not-a-real-token', mode: 'login' },
      origin,
      { Cookie: buyerCookie, 'x-csrf-token': buyerCsrf }
    );
    assert.equal(googleBad.status, 401);

    const googleOk = await postJson(
      port,
      '/api/v1/auth/google',
      { credential: 'mock-valid-token', mode: 'login', role: 'buyer' },
      origin,
      { Cookie: buyerCookie, 'x-csrf-token': buyerCsrf }
    );
    assert.ok(googleOk.status === 200 || googleOk.status === 201);

    const ratePath = path.join(dataDir, 'rate-limit-buckets.json');
    assert.ok(fs.existsSync(ratePath));
    const sizeA = fs.statSync(ratePath).size;
    await postJson(port, '/api/v1/auth/login', { phone: '0593100199', password: 'wrong-pass-xyz' }, origin);
    const sizeB = fs.statSync(ratePath).size;
    assert.ok(sizeB >= sizeA);

    const blockedPath = await getPath(port, '/data/store.json');
    assert.notEqual(blockedPath.status, 200);

    const adminPreview = await postJson(
      port,
      '/api/v1/admin/security/session-incident',
      { userId: 'usr_synth_incident_target', dryRun: true },
      origin,
      { Cookie: adminCookie, 'x-csrf-token': adminCsrf }
    );
    assert.equal(adminPreview.status, 200);
  } finally {
    await isolated.close();
  }

  if (beforeLive && fs.existsSync(liveStore)) {
    const afterLive = fingerprintDataFile(liveStore);
    assert.equal(afterLive.size, beforeLive.size);
    assert.equal(afterLive.sha256, beforeLive.sha256);
  }
});

function cookiePair(headers: http.IncomingHttpHeaders): string {
  const setCookie = headers['set-cookie'];
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const sid = list.find((c) => c.startsWith('sid='));
  return sid ? sid.split(';')[0] : '';
}

function postJson(
  port: number,
  reqPath: string,
  body: unknown,
  origin: string,
  extra: Record<string, string> = {}
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  const payload = JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method: 'POST',
        headers: {
          Host: `127.0.0.1:${port}`,
          Origin: origin,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          ...extra,
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode || 0, headers: res.headers, body: Buffer.concat(chunks) }));
      }
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

function getPathAuth(
  port: number,
  reqPath: string,
  origin: string,
  cookie: string
): Promise<number> {
  return new Promise((resolve, reject) => {
    const req = http.get(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        headers: { Host: `127.0.0.1:${port}`, Origin: origin, Cookie: cookie },
      },
      (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode || 0));
      }
    );
    req.on('error', reject);
  });
}

function getPath(port: number, reqPath: string): Promise<{ status: number }> {
  return new Promise((resolve, reject) => {
    const req = http.get(
      { hostname: '127.0.0.1', port, path: reqPath, headers: { Host: `127.0.0.1:${port}` } },
      (res) => {
        res.resume();
        res.on('end', () => resolve({ status: res.statusCode || 0 }));
      }
    );
    req.on('error', reject);
  });
}

function openWs(port: number, origin: string, cookie: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, {
      headers: { Origin: origin, Cookie: cookie, Host: `127.0.0.1:${port}` },
    });
    const timer = setTimeout(() => reject(new Error('ws open timeout')), 10_000);
    ws.on('open', () => {
      clearTimeout(timer);
      resolve(ws);
    });
    ws.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}