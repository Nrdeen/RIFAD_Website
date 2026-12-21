import crypto from 'node:crypto';

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

export function mintActionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}