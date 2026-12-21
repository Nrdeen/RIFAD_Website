import knowledgeDoc from './platformKnowledge.v1.json' with { type: 'json' };
import { helpCenterKnowledgeEntries } from './helpCenterEntries';

export type KnowledgeAccess = 'public' | 'auth' | 'seller' | 'admin';

export interface PlatformKnowledgeEntry {
  id: string;
  route?: string;
  access: KnowledgeAccess;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  sourceRef: string;
}

export interface RetrievedKnowledgeSnippet {
  id: string;
  score: number;
  titleAr: string;
  titleEn: string;
  excerptAr: string;
  excerptEn: string;
  route?: string;
  access: KnowledgeAccess;
}

const AR_STOPS = new Set(['في', 'من', 'على', 'عن', 'هل', 'ما', 'وش', 'ابي', 'أبي', 'the', 'a', 'an', 'is', 'how', 'to']);
const SYNONYM_GROUPS = [
  ['add', 'listing', 'publish', 'post', 'إعلان', 'نشر', 'اضافة', 'إضافة'],
  ['calculator', 'حاسبة', 'calc'],
  ['feast', 'وليمة', 'ولائم', 'عيد'],
  ['weight', 'weights', 'وزن', 'أوزان'],
  ['transport', 'نقل', 'شحن'],
];

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && !AR_STOPS.has(t));
}

function entryText(entry: PlatformKnowledgeEntry): string {
  return `${entry.titleAr} ${entry.titleEn} ${entry.bodyAr} ${entry.bodyEn} ${entry.route || ''}`;
}

const STATIC_ENTRIES: PlatformKnowledgeEntry[] = knowledgeDoc.entries as PlatformKnowledgeEntry[];

function allEntries(): PlatformKnowledgeEntry[] {
  return [...STATIC_ENTRIES, ...helpCenterKnowledgeEntries()];
}

export function listPlatformKnowledge(): PlatformKnowledgeEntry[] {
  return allEntries();
}

export function retrieveKnowledgeSnippets(
  query: string,
  options: { locale?: 'ar' | 'en'; limit?: number; isAuthenticated?: boolean } = {}
): RetrievedKnowledgeSnippet[] {
  const limit = options.limit ?? 4;
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];

  const scored = allEntries().map((entry) => {
    if (entry.access === 'auth' && !options.isAuthenticated) return null;
    if (entry.access === 'seller' || entry.access === 'admin') return null;
    const bag = tokenize(entryText(entry));
    const titleBag = tokenize(`${entry.titleAr} ${entry.titleEn}`);
    let score = 0;
    for (const t of tokens) {
      if (titleBag.includes(t)) score += 3;
      if (bag.includes(t)) score += 2;
      else if (bag.some((b) => b.includes(t) || t.includes(b))) score += 1;
    }
    if (entry.route && tokens.some((t) => entry.route!.toLowerCase().includes(t))) score += 2;
    for (const group of SYNONYM_GROUPS) {
      const qHit = tokens.some((t) => group.includes(t));
      const eHit = bag.some((b) => group.includes(b));
      if (qHit && eHit) score += 2;
    }
    return score > 0 ? { entry, score } : null;
  }).filter(Boolean) as Array<{ entry: PlatformKnowledgeEntry; score: number }>;

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(({ entry, score }) => ({
    id: entry.id,
    score,
    titleAr: entry.titleAr,
    titleEn: entry.titleEn,
    excerptAr: entry.bodyAr.slice(0, 280),
    excerptEn: entry.bodyEn.slice(0, 280),
    route: entry.route,
    access: entry.access,
  }));
}