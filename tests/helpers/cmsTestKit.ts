import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { hashPassword } from '../../server/auth/password';

export interface Session {
  cookie: string;
  csrf: string;
}

export const SYNTH_ADMIN = { phone: '0593100100', password: 'Synth-Admin-Pass12' };
export const SYNTH_BUYER = { phone: '0593100199', password: 'Synth-Incident-P12' };
export const SYNTH_SELLER = { phone: '0598880204', password: 'MirbahDemo2025!Commission' };

export async function login(baseUrl: string, creds: { phone: string; password: string }): Promise<Session> {
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify(creds),
  });
  assert.equal(res.status, 200, `login failed for ${creds.phone}`);
  const body = (await res.json()) as { csrfToken?: string };
  return { cookie: (res.headers.get('set-cookie') || '').split(';')[0], csrf: body.csrfToken || '' };
}

export async function call(
  baseUrl: string,
  session: Session | null,
  method: string,
  urlPath: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {}
): Promise<{ status: number; json: any; headers: Headers }> {
  const headers: Record<string, string> = { Origin: baseUrl, ...extraHeaders };
  if (session) {
    headers.Cookie = session.cookie;
    headers['X-CSRF-Token'] = session.csrf;
  }
  let payload: BodyInit | undefined;
  if (Buffer.isBuffer(body)) {
    payload = new Uint8Array(body);
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${urlPath}`, { method, headers, body: payload });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, json, headers: res.headers };
}

/** Adds an extra synthetic admin with a specific enterprise staff role (isolated DATA_DIR only). */
export async function addSyntheticStaffAdmin(
  dataDir: string,
  opts: { id: string; phone: string; password: string; staffRole: string }
): Promise<void> {
  const storePath = path.join(dataDir, 'store.json');
  const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
  const now = new Date().toISOString();
  store.users.push({
    id: opts.id,
    phone: opts.phone,
    email: `${opts.id}@example.invalid`,
    name: `Synthetic ${opts.staffRole}`,
    role: 'admin',
    status: 'active',
    createdAt: now,
    phoneVerifiedAt: now,
  });
  store.credentials.push({ userId: opts.id, passwordHash: await hashPassword(opts.password), updatedAt: now });
  fs.writeFileSync(storePath, JSON.stringify(store, null, 2), 'utf8');
  const entPath = path.join(dataDir, 'admin-enterprise-security.json');
  const ent = JSON.parse(fs.readFileSync(entPath, 'utf8'));
  ent.staff.push({
    userId: opts.id,
    staffRole: opts.staffRole,
    status: 'active',
    ownerProtected: false,
    mustChangePassword: false,
    mfaEnabled: false,
    updatedAt: now,
  });
  fs.writeFileSync(entPath, JSON.stringify(ent, null, 2), 'utf8');
}

function crc32(buf: Buffer): number {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** A real, decodable RGB PNG of the given size and color. */
export function makePng(width: number, height: number, rgb: [number, number, number] = [199, 154, 84]): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x++) {
    row[1 + x * 3] = rgb[0];
    row[2 + x * 3] = rgb[1];
    row[3 + x * 3] = rgb[2];
  }
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** PNG signature + IHDR declaring huge dimensions (decompression-bomb probe; tiny on disk). */
export function makePngHeaderOnly(width: number, height: number): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr)]);
}

/** Minimal VP8L (lossless WebP) container declaring the given dimensions. */
export function makeWebpHeader(width: number, height: number): Buffer {
  const bits = ((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14);
  const payload = Buffer.alloc(5 + 16);
  payload[0] = 0x2f;
  payload.writeUInt32LE(bits >>> 0, 1);
  const vp8l = Buffer.concat([Buffer.from('VP8L', 'ascii'), Buffer.alloc(4), payload]);
  vp8l.writeUInt32LE(payload.length, 4);
  const riff = Buffer.alloc(12);
  riff.write('RIFF', 0, 'ascii');
  riff.writeUInt32LE(4 + vp8l.length, 4);
  riff.write('WEBP', 8, 'ascii');
  return Buffer.concat([riff, vp8l]);
}

export async function uploadImage(baseUrl: string, session: Session, bytes: Buffer, query = 'folder=banners&altAr=صورة&altEn=Image') {
  return call(baseUrl, session, 'POST', `/api/v1/admin/cms/media?${encodeURI(query)}`, bytes, {
    'Content-Type': 'image/png',
    'X-File-Name': 'banner.png',
  });
}
