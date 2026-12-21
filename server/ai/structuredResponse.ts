import type {
  AiBreederCard,
  AiChatResponse,
  AiListingCard,
  AiMarketStats,
  AiStructuredResponseV1,
} from './types';

export function buildStructuredResponseV1(params: {
  reply: string;
  cards: AiListingCard[];
  breederCards?: AiBreederCard[];
  stats?: AiMarketStats | null;
  suggestedFollowUps: string[];
  links?: AiStructuredResponseV1['links'];
  calculator?: AiStructuredResponseV1['calculator'];
}): AiStructuredResponseV1 {
  return {
    version: 1,
    text: params.reply,
    listingCards: params.cards.length ? params.cards : undefined,
    breederCards: params.breederCards?.length ? params.breederCards : undefined,
    stats: params.stats ?? undefined,
    links: params.links?.length ? params.links : undefined,
    calculator: params.calculator,
    followUps: params.suggestedFollowUps.slice(0, 4),
  };
}

export function validateStructuredResponseV1(raw: unknown): AiStructuredResponseV1 | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as AiStructuredResponseV1;
  if (o.version !== 1 || typeof o.text !== 'string') return null;
  if (o.text.length > 12_000) return null;
  if (o.listingCards && (!Array.isArray(o.listingCards) || o.listingCards.length > 8)) return null;
  if (o.breederCards && (!Array.isArray(o.breederCards) || o.breederCards.length > 8)) return null;
  if (o.followUps && (!Array.isArray(o.followUps) || o.followUps.some((f) => typeof f !== 'string'))) {
    return null;
  }
  return o;
}

export function attachStructuredToChatResponse(
  response: AiChatResponse,
  structured: AiStructuredResponseV1
): AiChatResponse {
  return { ...response, structured };
}