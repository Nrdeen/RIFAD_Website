import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createSeedData } from '../../server/domain/marketplace';
import { createUserRecord } from '../../server/auth/accounts';
import { hashPassword } from '../../server/auth/password';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function credentialUpdatedAt(storePath: string, userId: string): string | null {
  const store = JSON.parse(fs.readFileSync(storePath, 'utf8')) as {
    credentials?: { userId: string; updatedAt: string }[];
  };
  return store.credentials?.find((c) => c.userId === userId)?.updatedAt ?? null;
}

test('manage-users set-password persists hash in isolated JSON store (synthetic)', async () => {
  const tempRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-owner-pw-'));
  const dataDir = path.join(tempRoot, 'data');
  await fs.promises.mkdir(dataDir, { recursive: true });

  const user = createUserRecord({
    name: 'Test Admin',
    phone: null,
    username: 'test.owner.admin',
    role: 'admin',
  });
  const initialHash = await hashPassword('InitialSynthPwd1!');
  const store = createSeedData();
  store.users = [user];
  store.credentials = [{ userId: user.id, passwordHash: initialHash, updatedAt: new Date(0).toISOString() }];
  store.sessions = [];
  const storePath = path.join(dataDir, 'store.json');
  await fs.promises.writeFile(storePath, JSON.stringify(store, null, 2), 'utf8');

  const before = credentialUpdatedAt(storePath, user.id);
  assert.ok(before);

  const synthetic = 'Synth-Owner-Pass12';
  const result = spawnSync(
    'npx',
    ['tsx', 'scripts/manage-users.ts', 'set-password', '--username', 'test.owner.admin'],
    {
      cwd: REPO_ROOT,
      shell: true,
      env: {
        ...process.env,
        DATA_DIR: dataDir,
        STORAGE_BACKEND: 'json',
        ADMIN_PASSWORD: synthetic,
        MANAGE_USERS_PROMPTS: 'en',
        MANAGE_USERS_IGNORE_ONCE: '1',
      },
      encoding: 'utf8',
    }
  );

  assert.equal(
    result.status,
    0,
    `status=${result.status} signal=${result.signal}\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`
  );
  const after = credentialUpdatedAt(storePath, user.id);
  assert.ok(after);
  assert.notEqual(after, before);
});

test('owner-set-password.ps1 parses without syntax errors', () => {
  if (process.platform !== 'win32') return;
  const ps1 = path.join(REPO_ROOT, 'scripts', 'owner-set-password.ps1');
  const check = spawnSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      "$e=$null; [void][System.Management.Automation.Language.Parser]::ParseFile('" +
        ps1.replace(/'/g, "''") +
        "', [ref]$null, [ref]$e); if ($e) { $e | ForEach-Object { $_.ToString() }; exit 1 } else { exit 0 }",
    ],
    { encoding: 'utf8' }
  );
  assert.equal(check.status, 0, check.stderr || check.stdout);
});