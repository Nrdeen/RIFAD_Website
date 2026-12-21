import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { JsonInquiryStore } from '../../server/splitData/jsonInquiryStore';
import { JsonNewsletterStore } from '../../server/splitData/jsonNewsletterStore';
import { createSplitDataStores } from '../../server/splitData/factory';
import { loadConfig } from '../../server/config';

test('SEC-SPLIT-01 json inquiry store append and admin update', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mirbah-inq-'));
  const store = new JsonInquiryStore(dir);
  await store.append({
    kind: 'contact',
    referenceId: 'MSG-TEST1',
    receivedAt: new Date().toISOString(),
    message: 'hello',
    email: 'a@example.com',
    status: 'new',
  });
  const all = await store.listAll();
  assert.equal(all.length, 1);
  const updated = await store.updateByReferenceId('MSG-TEST1', {
    status: 'resolved',
    adminNote: 'done',
    reviewedByName: 'Admin',
    reviewedAt: new Date().toISOString(),
  });
  assert.equal(updated?.status, 'resolved');
});

test('SEC-SPLIT-01 json newsletter store dedupes email', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mirbah-nl-'));
  const store = new JsonNewsletterStore(dir);
  const at = new Date().toISOString();
  assert.equal(await store.subscribe({ email: 'User@Example.com', source: 'test', subscribedAt: at }), 'created');
  assert.equal(await store.subscribe({ email: 'user@example.com', source: 'test', subscribedAt: at }), 'exists');
});

test('split data factory uses json when STORAGE_BACKEND=json', () => {
  const config = loadConfig({ NODE_ENV: 'development', STORAGE_BACKEND: 'json' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mirbah-split-'));
  const stores = createSplitDataStores(config, dir);
  assert.equal(stores.splitBackend, 'json');
  assert.equal(stores.inquiryStore.backend, 'json');
});