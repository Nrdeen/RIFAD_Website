/**
 * One-off verification after owner enterprise bootstrap (RIPP-31 CMS access fix).
 * Does not modify data.
 */
import { JsonAdminEnterpriseStore } from '../server/adminEnterprise/enterpriseStore.ts';
import { resolveActiveStaffRole } from '../server/adminEnterprise/adminRbacMiddleware.ts';
import { roleHasPermission } from '../server/adminEnterprise/rbac.ts';

const DATA = 'C:/Users/nrdan/Desktop/RIFAD/data';
const base = 'http://127.0.0.1:3002';
const store = new JsonAdminEnterpriseStore(DATA);

const khaled = 'usr_4ddd425b';
const demo = 'usr_mirbah_demo_admin';
const kRole = await resolveActiveStaffRole(store, khaled);
const dRole = await resolveActiveStaffRole(store, demo);
const out = {
  khaled: { role: kRole, publish: roleHasPermission(kRole, 'cms:publish'), legal: roleHasPermission(kRole, 'cms:legal') },
  demoAdmin: { role: dRole, edit: roleHasPermission(dRole, 'cms:edit') },
};

async function login(creds) {
  const res = await fetch(`${base}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify(creds),
  });
  const json = await res.json().catch(() => ({}));
  const cookies = res.headers.getSetCookie?.() ?? [(res.headers.get('set-cookie') || '').split(',')[0]].filter(Boolean);
  const cookie = cookies.map((line) => line.split(';')[0]).join('; ');
  return { status: res.status, cookie, csrf: json.csrfToken, role: json.user?.role };
}

const demoSession = await login({ phone: '0598880103', password: 'MirbahDemo2025!Admin' });
out.demoLogin = { status: demoSession.status, hasCookie: Boolean(demoSession.cookie), role: demoSession.role };
const meRes = await fetch(`${base}/api/v1/admin/cms/me`, { headers: { Cookie: demoSession.cookie, Origin: base } });
const meText = await meRes.text();
let meJson = {};
try {
  meJson = JSON.parse(meText);
} catch {
  meJson = { raw: meText.slice(0, 200) };
}
out.demoMe = { status: meRes.status, staffRole: meJson.staffRole, permissionCount: meJson.permissions?.length, code: meJson.code };

const pubRes = await fetch(`${base}/api/v1/admin/cms/documents/announcements/publish`, {
  method: 'POST',
  headers: {
    Cookie: demoSession.cookie,
    Origin: base,
    'Content-Type': 'application/json',
    'X-CSRF-Token': demoSession.csrf || '',
  },
  body: JSON.stringify({ confirm: true, expectedDraftRevision: 1, note: 'probe' }),
});
out.demoPublish = { status: pubRes.status, code: (await pubRes.json()).code };

const buyerSession = await login({ phone: '0598880102', password: 'MirbahDemo2025!Buyer' });
const buyerMe = await fetch(`${base}/api/v1/admin/cms/me`, { headers: { Cookie: buyerSession.cookie, Origin: base } });
out.buyerCms = buyerMe.status;

const entRes = await fetch(`${base}/api/v1/admin/enterprise/staff`, { headers: { Cookie: demoSession.cookie, Origin: base } });
out.demoEnterpriseStaff = { status: entRes.status, code: (await entRes.json().catch(() => ({}))).code };

console.log(JSON.stringify(out, null, 2));