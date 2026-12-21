/** Write a hydrate-safe minimal store.json for disposable PG migrate rehearsal. */
import fs from 'node:fs';
import path from 'node:path';
import { loadStore, makeStorePaths } from '../server/domain/marketplace';

const out = process.argv[2];
if (!out) {
  console.error('Usage: npx tsx scripts/seed-synthetic-store-json-core.ts <output-store.json>');
  process.exit(2);
}
const dir = path.dirname(path.resolve(out));
fs.mkdirSync(dir, { recursive: true });
const paths = makeStorePaths(dir);
if (fs.existsSync(paths.storePath)) {
  fs.unlinkSync(paths.storePath);
}
const store = loadStore(paths);
fs.writeFileSync(out, JSON.stringify(store, null, 2), 'utf8');
console.log(JSON.stringify({ ok: true, out, userCount: store.users.length }, null, 2));