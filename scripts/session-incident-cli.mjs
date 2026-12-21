#!/usr/bin/env node
/**
 * Operator CLI for session-incident preview/execute against a running MIRBAH instance.
 * Default: dry-run preview only. Execute requires --execute plus isolated rehearsal env.
 *
 * Env: MIRBAH_BASE_URL, MIRBAH_ADMIN_PHONE, MIRBAH_ADMIN_PASSWORD
 * Execute also requires: MIRBAH_SESSION_INCIDENT_ISOLATED=1 and SESSION_INCIDENT_ISOLATED on the server.
 */
const args = process.argv.slice(2);
const execute = args.includes('--execute');
const userId = args.find((a) => !a.startsWith('--'));
if (!userId) {
  console.error('Usage: node scripts/session-incident-cli.mjs <userId> [--execute]');
  process.exit(2);
}

const BASE = (process.env.MIRBAH_BASE_URL || process.env.APP_BASE_URL || '').replace(/\/$/, '');
const phone = process.env.MIRBAH_ADMIN_PHONE || '';
const password = process.env.MIRBAH_ADMIN_PASSWORD || '';
if (!BASE || !phone || !password) {
  console.error('Set MIRBAH_BASE_URL, MIRBAH_ADMIN_PHONE, MIRBAH_ADMIN_PASSWORD');
  process.exit(2);
}

function isLoopbackBase(url) {
  try {
    const u = new URL(url);
    return u.hostname === '127.0.0.1' || u.hostname === 'localhost';
  } catch {
    return false;
  }
}

if (execute) {
  if (process.env.MIRBAH_SESSION_INCIDENT_ISOLATED !== '1') {
    console.error(
      'Refusing --execute: set MIRBAH_SESSION_INCIDENT_ISOLATED=1 for disposable/isolated rehearsal only.'
    );
    process.exit(2);
  }
  if (!isLoopbackBase(BASE)) {
    console.error('Refusing --execute against non-loopback base URL.');
    process.exit(2);
  }
}

async function login() {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    body: JSON.stringify({ phone, password }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || `login failed ${res.status}`);
  }
  const setCookie = res.headers.getSetCookie?.() || [];
  const sid = setCookie.map((l) => l.split(';')[0]).find((p) => p.startsWith('sid='));
  return { cookie: sid || '', csrf: json.csrfToken };
}

async function incident(session, dryRun) {
  const res = await fetch(`${BASE}/api/v1/admin/security/session-incident`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: BASE,
      Cookie: session.cookie,
      'x-csrf-token': session.csrf,
    },
    body: JSON.stringify({ userId, dryRun }),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

const session = await login();
const result = await incident(session, !execute);
console.log(JSON.stringify({ execute, status: result.status, body: result.json }, null, 2));
if (result.status >= 400) process.exit(1);