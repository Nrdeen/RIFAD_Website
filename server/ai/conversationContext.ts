import type { AiChatHistoryItem, NormalizedSaudiQuery } from './types';
import { normalizeSaudiQuery } from './saudiQueryNormalizer';

const MAX_HISTORY_TURNS = 12;
const MAX_SUMMARY_CHARS = 600;

export interface ConversationTurnSummary {
  recentTurns: AiChatHistoryItem[];
  activeFiltersSummary: string;
  truncated: boolean;
}

export function trimChatHistory(history: AiChatHistoryItem[]): AiChatHistoryItem[] {
  if (!Array.isArray(history)) return [];
  const sane = history.filter(
    (h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string'
  );
  if (sane.length <= MAX_HISTORY_TURNS) return sane;
  return sane.slice(-MAX_HISTORY_TURNS);
}

/** Merge last user messages into one normalized query for filter carry-over. */
export function summarizeConversationFilters(
  history: AiChatHistoryItem[],
  latestMessage: string
): ConversationTurnSummary {
  const recentTurns = trimChatHistory(history);
  const userBlob = [...recentTurns.filter((m) => m.role === 'user').map((m) => m.content), latestMessage]
    .join(' ')
    .slice(-MAX_SUMMARY_CHARS);
  const nq: NormalizedSaudiQuery = normalizeSaudiQuery(userBlob);
  const parts: string[] = [];
  if (nq.breedId) parts.push(`breed:${nq.breedId}`);
  if (nq.regionId) parts.push(`region:${nq.regionId}`);
  if (nq.city) parts.push(`city:${nq.city}`);
  if (nq.maxPrice !== undefined) parts.push(`maxPrice:${nq.maxPrice}`);
  if (nq.minPrice !== undefined) parts.push(`minPrice:${nq.minPrice}`);
  return {
    recentTurns,
    activeFiltersSummary: parts.join(' | ') || 'none',
    truncated: history.length > MAX_HISTORY_TURNS,
  };
}