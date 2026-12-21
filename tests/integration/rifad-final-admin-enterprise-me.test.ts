import assert from 'node:assert/strict';
import { test } from 'node:test';
import { login } from '../helpers/cmsTestKit';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';

test('GET /api/v1/admin/enterprise/me returns staff role for synthetic super_admin', { timeout: 120_000 }, async () => {
  const handle = await startIsolatedMirbah();
  try {
    const session = await login(handle.baseUrl, { phone: '0593100100', password: 'Synth-Admin-Pass12' });
    const res = await fetch(`${handle.baseUrl}/api/v1/admin/enterprise/me`, {
      headers: { Cookie: session.cookie, Origin: handle.baseUrl },
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { staffRole: string; permissions: string[] };
    assert.equal(body.staffRole, 'super_admin');
    assert.ok(body.permissions.includes('*'));
  } finally {
    await handle.close();
  }
});