import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';

async function httpJson(
  port: number,
  method: string,
  reqPath: string,
  body?: unknown,
  headers: Record<string, string> = {}
): Promise<{ status: number; json: any; setCookie: string[] }> {
  const payload = body ? JSON.stringify(body) : '';
  return await new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers: {
          Host: `127.0.0.1:${port}`,
          Origin: `http://127.0.0.1:${port}`,
          'Content-Type': 'application/json',
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json: any = {};
          try {
            json = text ? JSON.parse(text) : {};
          } catch {
            json = { raw: text };
          }
          resolve({
            status: res.statusCode || 0,
            json,
            setCookie: res.headers['set-cookie'] || [],
          });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('phase03 isolated auth: register 201, dup 202 no session, login, logout, change-password', async () => {
  const iso = await startIsolatedMirbah();
  try {
    const { port } = iso;
    const phone = `0593${String(Date.now()).slice(-6)}`;
    const password = 'Harness-Register12';
    const reg = await httpJson(port, 'POST', '/api/v1/auth/register', {
      name: 'Harness Buyer',
      phone,
      password,
      role: 'buyer',
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.setCookie.some((c) => c.startsWith('sid=')), 'register should set session');

    const dup = await httpJson(port, 'POST', '/api/v1/auth/register', {
      name: 'Harness Buyer',
      phone,
      password,
      role: 'buyer',
    });
    assert.equal(dup.status, 202);
    assert.ok(!dup.setCookie.some((c) => c.startsWith('sid=')), 'duplicate register must not issue session');

    const login = await httpJson(port, 'POST', '/api/v1/auth/login', { phone, password });
    assert.equal(login.status, 200);
    const cookie = login.setCookie.map((l) => l.split(';')[0]).find((p) => p.startsWith('sid=')) || '';
    const csrf = login.json.csrfToken;

    const newPassword = 'Harness-Changed-P12';
    const chg = await httpJson(
      port,
      'POST',
      '/api/v1/auth/change-password',
      { currentPassword: password, newPassword },
      { Cookie: cookie, 'x-csrf-token': csrf }
    );
    assert.equal(chg.status, 200);

    const logout = await httpJson(port, 'POST', '/api/v1/auth/logout', {}, {
      Cookie: cookie,
      'x-csrf-token': csrf,
    });
    assert.equal(logout.status, 200);
  } finally {
    await iso.close();
  }
});