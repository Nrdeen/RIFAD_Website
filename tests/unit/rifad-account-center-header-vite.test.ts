import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const root = path.resolve(import.meta.dirname, '../..');

describe('RIFAD account center — Vite fs deny must not block accountCenter modules', () => {
  it('vite.config.ts and server.ts scope data deny to repository /data only', () => {
    const vite = readFileSync(path.join(root, 'vite.config.ts'), 'utf8');
    const server = readFileSync(path.join(root, 'server.ts'), 'utf8');
    assert.doesNotMatch(vite, /\*\*\/data\/\*\*/);
    assert.doesNotMatch(server, /\*\*\/data\/\*\*/);
    assert.match(vite, /['"]data\/\*\*['"]/);
    assert.match(server, /['"]data\/\*\*['"]/);
  });
});

describe('RIFAD account center — header account dropdown', () => {
  it('lists only profile, optional admin (RBAC), and keeps sign-out elsewhere', () => {
    const header = readFileSync(path.join(root, 'src/components/Header.tsx'), 'utf8');
    const menuBlock = header.slice(
      header.indexOf('const accountMenuItems'),
      header.indexOf('const cancelHoverClose'),
    );
    assert.match(menuBlock, /key: 'profile'/);
    assert.doesNotMatch(menuBlock, /key: 'command'/);
    assert.doesNotMatch(menuBlock, /key: 'my-listings'/);
    assert.doesNotMatch(menuBlock, /key: 'analytics'/);
    assert.doesNotMatch(menuBlock, /key: 'messages'/);
    assert.doesNotMatch(menuBlock, /key: 'subscription'/);
    assert.match(menuBlock, /hasAdminNav/);
    assert.match(menuBlock, /Admin Dashboard/);
    assert.match(menuBlock, /لوحة الإدارة/);
  });
});