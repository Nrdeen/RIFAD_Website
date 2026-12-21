import type { MarketplaceRepository } from '../repositories/types';
import type { AiConversationStore } from '../ai/conversationsStore';
import { PRIVACY_EXPORT_FIELD_MATRIX } from './exportFieldMatrix';
import { buildPrivacyExportBundle } from './export';

function sanitizeConversationsForExport(
  conversations: Array<{
    id: string;
    messages?: Array<{ id: string; senderId: string; body: string; createdAt: string }>;
    otherParticipantId?: string;
    otherParticipantName?: string;
  }>,
  userId: string
) {
  return conversations.map((c) => ({
    id: c.id,
    otherParticipantId: c.otherParticipantId,
    otherParticipantName: c.otherParticipantName,
    messages: (c.messages || []).map((m) =>
      m.senderId === userId
        ? { id: m.id, senderId: m.senderId, body: m.body, createdAt: m.createdAt, scope: 'self' as const }
        : {
            id: m.id,
            senderId: 'third_party_redacted',
            body: '',
            createdAt: m.createdAt,
            scope: 'third_party_metadata_only' as const,
          }
    ),
  }));
}

function sanitizeAiConversations(
  ownerKey: string,
  list: ReturnType<AiConversationStore['list']>,
  getDetail: (id: string) => ReturnType<AiConversationStore['get']>
) {
  return list.map((summary) => {
    const detail = getDetail(summary.id);
    return {
      id: summary.id,
      title: summary.title,
      updatedAt: summary.updatedAt,
      messages: (detail?.messages || []).map((m) => ({
        id: m.id,
        role: m.role,
        createdAt: m.createdAt,
        content: typeof m.content === 'string' ? m.content.slice(0, 4000) : '',
        attachmentCount: m.attachments?.length ?? 0,
      })),
      ownerKey,
    };
  });
}

export async function collectPrivacyExportForUser(input: {
  repo: MarketplaceRepository;
  user: { id: string; name?: string; phone?: string | null; email?: string | null; role?: string; createdAt?: string };
  aiStore?: AiConversationStore | null;
}): Promise<Record<string, unknown>> {
  const { repo, user } = input;
  const activity = await repo.getUserActivity(user);
  const listings = await repo.queryListings(
    {
      status: '',
      sellerId: user.id,
      includeAllStatuses: true,
      availability: 'published',
      q: '',
      categoryId: 'all',
      subCategoryId: 'all',
      breedId: 'all',
      regionId: 'all',
      city: '',
      sex: 'all',
      verifiedOnly: false,
      vaccinatedOnly: false,
      negotiableOnly: false,
      acceptsOffersOnly: false,
      sort: 'newest',
      limit: 500,
      offset: 0,
    },
    user
  );

  const sellerVerification = await repo.getSellerVerification(user).catch(() => null);

  let aiSection: unknown[] = [];
  if (input.aiStore) {
    await input.aiStore.ready;
    const ownerKey = `user:${user.id}`;
    const summaries = input.aiStore.list(ownerKey);
    aiSection = sanitizeAiConversations(ownerKey, summaries, (id) => input.aiStore!.get(ownerKey, id));
  }

  const base = buildPrivacyExportBundle({
    user,
    seller: sellerVerification,
    listingIds: (listings.listings || []).map((l: { id: string }) => l.id),
    listingsSummary: (listings.listings || []).map((l: Record<string, unknown>) => ({
      id: l.id,
      title: l.title,
      status: l.status,
      updatedAt: l.updatedAt,
    })),
    favorites: activity.favoriteIds,
    likedListingIds: activity.likedListingIds,
    priceOffers: activity.priceOffers,
    conversations: sanitizeConversationsForExport(activity.conversations || [], user.id),
    notifications: (activity.notifications || []).map((n: { id: string; title?: string; createdAt?: string; read?: boolean }) => ({
      id: n.id,
      title: n.title,
      createdAt: n.createdAt,
      read: n.read,
    })),
    commission: {
      eligibility: activity.commissionEligibility,
      myRecords: activity.myCommissionRecords,
    },
    aiConversations: aiSection,
    legalFieldMatrix: PRIVACY_EXPORT_FIELD_MATRIX,
  });

  return base;
}