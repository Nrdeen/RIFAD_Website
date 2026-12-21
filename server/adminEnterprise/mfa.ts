import crypto from 'node:crypto';
import { generateSecret, generateURI, verify } from 'otplib';
import { hashPassword, verifyPassword } from '../auth/password';

const ISSUER = 'RIFAD-Admin';

export function generateTotpSecret(): string {
  return generateSecret();
}

export function buildOtpAuthUrl(username: string, secret: string): string {
  return generateURI({ issuer: ISSUER, label: username || 'admin', secret });
}

export function sealTotpSecret(secret: string, pepper: string): string {
  const key = crypto.createHash('sha256').update(pepper).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64url');
}

export function unsealTotpSecret(sealed: string, pepper: string): string {
  const buf = Buffer.from(sealed, 'base64url');
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const data = buf.subarray(28);
  const key = crypto.createHash('sha256').update(pepper).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

export async function verifyTotp(
  secret: string,
  token: string,
  lastStep?: number
): Promise<{ ok: boolean; step?: number }> {
  const step = Math.floor(Date.now() / 1000 / 30);
  if (lastStep !== undefined && step <= lastStep) {
    return { ok: false };
  }
  const result = await verify({ secret, token: token.replace(/\s/g, '') });
  const ok = result.valid === true;
  return { ok, step: ok ? step : undefined };
}

export function generateRecoveryCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    codes.push(crypto.randomBytes(5).toString('hex').slice(0, 10).toUpperCase());
  }
  return codes;
}

export async function hashRecoveryCode(code: string): Promise<string> {
  return hashPassword(code);
}

export async function verifyRecoveryCode(hash: string, code: string): Promise<boolean> {
  return verifyPassword(hash, code);
}