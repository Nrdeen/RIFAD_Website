import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function assertMobileChipTablist(src: string, label: string) {
  assert.match(
    src,
    /role="tablist"[\s\S]*flex flex-wrap sm:flex-nowrap[\s\S]*w-full min-w-0/,
    `${label}: tablist must wrap below sm and stay width-contained at 320px`,
  );
}

test('breeders directory: verification filter chips wrap on narrow mobile (no page-wide min-width)', () => {
  const directory = fs.readFileSync(
    path.join(root, 'src', 'components', 'BreedersAndGuidesView.tsx'),
    'utf8',
  );
  assertMobileChipTablist(directory, 'BreedersAndGuidesView');
  assert.match(
    directory,
    /breeders-directory-controls[\s\S]*flex flex-col sm:flex-row sm:flex-wrap/,
    'filter footer row should stack on mobile to avoid chip rail overflow',
  );

});