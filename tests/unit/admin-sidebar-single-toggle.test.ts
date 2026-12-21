import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import path from 'node:path';

test('MaraiAdminShell exposes one desktop sidebar collapse control (data-testid)', () => {
  const file = path.join(process.cwd(), 'src/components/admin/marai/MaraiAdminShell.tsx');
  const src = readFileSync(file, 'utf8');
  const matches = src.match(/data-testid="admin-sidebar-collapse-toggle"/g) || [];
  assert.equal(matches.length, 1, 'expected exactly one collapse toggle');
});