import type { PrivacyExportFieldDecision } from './exportFieldMatrix';

/** Portable export shape for authenticated data-subject access (no secrets). */
export function buildPrivacyExportBundle(input: {
  user: { id: string; name?: string; phone?: string | null; email?: string | null; role?: string; createdAt?: string };
  seller?: Record<string, unknown> | null;
  listingIds?: string[];
  conversationIds?: string[];
  listingsSummary?: Array<Record<string, unknown>>;
  favorites?: string[];
  likedListingIds?: string[];
  priceOffers?: unknown[];
  conversations?: unknown[];
  notifications?: unknown[];
  commission?: Record<string, unknown>;
  aiConversations?: unknown[];
  legalFieldMatrix?: PrivacyExportFieldDecision[];
}): Record<string, unknown> {
  const extended =
    input.listingsSummary ||
    input.favorites ||
    input.priceOffers ||
    input.conversations ||
    input.commission ||
    input.aiConversations ||
    input.legalFieldMatrix;

  return {
    schemaVersion: extended ? 'rifad-privacy-export.v2' : 'rifad-privacy-export.v1',
    exportedAt: new Date().toISOString(),
    subject: {
      userId: input.user.id,
      name: input.user.name || '',
      phone: input.user.phone ?? null,
      email: input.user.email ?? null,
      role: input.user.role,
      memberSince: input.user.createdAt,
    },
    sellerProfile: input.seller ?? null,
    listingIds: input.listingIds ?? [],
    conversationIds:
      input.conversationIds ??
      (input.conversations || [])
        .map((c) => (c && typeof c === 'object' && 'id' in c ? String((c as { id?: string }).id || '') : ''))
        .filter(Boolean),
    listings: input.listingsSummary ?? [],
    favorites: input.favorites ?? [],
    likedListingIds: input.likedListingIds ?? [],
    priceOffers: input.priceOffers ?? [],
    conversations: input.conversations ?? [],
    notifications: input.notifications ?? [],
    commission: input.commission ?? null,
    aiConversations: input.aiConversations ?? [],
    legalFieldMatrix: input.legalFieldMatrix ?? [],
    note: 'Credentials, sessions, CSRF secrets, and third-party tokens are excluded.',
  };
}