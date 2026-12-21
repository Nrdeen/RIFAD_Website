import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

describe('RIFAD-015A accessible gold accent tokens', () => {
  it('keeps light-theme --color-gold-hover at owner-approved accessible value', () => {
    const css = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf8');
    assert.match(css, /--color-gold-hover:\s*#7A582B;/);
    assert.doesNotMatch(css, /--color-gold-hover:\s*#9A7440;/);
  });
});