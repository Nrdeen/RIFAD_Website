import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

test('App shell includes skip link and main landmark for keyboard users', () => {
  const appTsx = fs.readFileSync(path.join(process.cwd(), 'src', 'App.tsx'), 'utf8');
  assert.match(appTsx, /skip/i);
  assert.match(appTsx, /main-content|id="main-content"/);
});