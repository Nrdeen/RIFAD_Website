import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { hashPassword } from '../../server/auth/password';
import { createSeedData } from '../../server/domain/marketplace';
import { startServer } from '../../server';

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const addr = s.address();
      s.close(() => resolve(typeof addr === 'object' && addr ? addr.port : 0));
    });
    s.on('error', reject);
  });
}

function jsonRequest(
  port: number,
  pathname: string,
  body: unknown,
  headers: Record<string, string> = {}
): Promise<{ status: number; body: Buffer; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method: 'POST',
        path: pathname,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(data),
          ...headers,
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () =>
          resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks), headers: res.headers })
        );
      }
    );
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

test('username login on isolated JSON store', { timeout: 120_000 }, async () => {
  const tempRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-013a-auth-'));
  const dataDir = path.join(tempRoot, 'data');
  await fs.promises.mkdir(dataDir, { recursive: true });
  const password = 'TestUsernameLogin1!';
  const passwordHash = await hashPassword(password);
  const store = createSeedData();
  store.users = [
    {
      id: 'usr_013a_admin',
      phone: null,
      username: 'khaled.admin',
      email: 'khaled.admin@users.mirbah.local',
      name: 'خالد',
      role: 'admin',
      status: 'active',
      createdAt: new Date().toISOString(),
    },
  ];
  store.credentials = [
    { userId: 'usr_013a_admin', passwordHash, updatedAt: new Date().toISOString() },
  ];
  store.sessions = [];
  await fs.promises.writeFile(path.join(dataDir, 'store.json'), JSON.stringify(store, null, 2), 'utf8');

  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const server = await startServer({
    env: {
      NODE_ENV: 'development',
      PORT: String(port),
      DATA_DIR: dataDir,
      STORAGE_BACKEND: 'json',
      DEMO_ACCOUNTS: 'false',
      AI_ASSISTANT_ENABLED: 'false',
      SESSION_SECRET: 'rifad-013a-test-secret-32-characters',
      BIND_HOST: '127.0.0.1',
    },
    serveFrontend: false,
  });
  try {
    const login = await jsonRequest(
      port,
      '/api/v1/auth/login',
      { username: 'khaled.admin', password },
      { Origin: origin }
    );
    assert.equal(login.status, 200);
    const body = JSON.parse(login.body.toString('utf8')) as { user?: { role?: string; username?: string } };
    assert.equal(body.user?.role, 'admin');
    assert.equal(body.user?.username, 'khaled.admin');
  } finally {
    await server.close();
  }
});