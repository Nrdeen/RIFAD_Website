import crypto from 'node:crypto';
import type { GoogleIdentityRecord } from './types';
import { normalizeUsername } from './username';

export function createUserRecord(input: {
  name: string;
  phone: string | null;
  email?: string;
  username?: string | null;
  role: 'buyer' | 'seller' | 'admin';
  isDemo?: boolean;
}) {
  const id = `usr_${crypto.randomUUID().slice(0, 8)}`;
  const cleanPhone = typeof input.phone === 'string' && input.phone.trim() ? input.phone.trim() : null;
  const cleanUsername = input.username ? normalizeUsername(input.username) : null;
  const fallbackEmail = cleanPhone
    ? `${cleanPhone}@mirbah.sa`
    : cleanUsername
      ? `${cleanUsername}@users.mirbah.local`
      : `${id}@users.mirbah.local`;
  const cleanEmail =
    typeof input.email === 'string' && input.email.trim()
      ? input.email.trim().toLowerCase().slice(0, 255)
      : fallbackEmail;

  return {
    id,
    phone: cleanPhone,
    ...(cleanUsername ? { username: cleanUsername } : {}),
    email: cleanEmail,
    name: input.name,
    role: input.role,
    status: 'active',
    phoneVerifiedAt: null as string | null,
    createdAt: new Date().toISOString(),
    ...(input.isDemo ? { isDemo: true } : {}),
  };
}

export function createGoogleIdentityRecord(input: {
  userId: string;
  provider?: 'google' | 'facebook';
  subject: string;
  email: string;
  emailVerified: boolean;
  name: string;
  pictureUrl?: string | null;
}): GoogleIdentityRecord {
  const nowIso = new Date().toISOString();
  const provider: 'google' | 'facebook' = input.provider === 'facebook' ? 'facebook' : 'google';
  return {
    id: `${provider === 'facebook' ? 'fbid' : 'gid'}_${crypto.randomUUID().slice(0, 10)}`,
    userId: input.userId,
    provider,
    subject: input.subject,
    email: input.email.trim().toLowerCase(),
    emailVerified: Boolean(input.emailVerified),
    name: input.name,
    pictureUrl: input.pictureUrl || null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildSellerProfile(
  user: { id: string; name: string; phone?: string | null },
  extra: { regionId?: string; city?: string } = {}
) {
  const nowIso = new Date().toISOString();
  const phone = typeof user.phone === 'string' ? user.phone.trim() : '';
  return {
    userId: user.id,
    displayName: `مراح ${user.name}`,
    bio: 'مربٍ وبائع مواشٍ مسجل في منصة رِفاد.',
    regionId: extra.regionId || 'reg_riyadh',
    city: extra.city || 'الرياض',
    phone,
    whatsapp: phone ? `966${phone.replace(/^0/, '')}` : '',
    verificationStatus: 'Pending' as const,
    verifiedAt: null as string | null,
    verificationNote: null as string | null,
    verificationRequestedAt: nowIso,
    verificationReviewedAt: null as string | null,
    yearsExperience: 3,
    specialty: 'أغنام وماعز',
    rating: 0,
    ratingCount: 0,
    totalSales: 0,
  };
}
