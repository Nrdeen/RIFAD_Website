export type AiReadOnlyToolId =
  | 'searchPublishedListings'
  | 'getBreedPriceGuides'
  | 'getMarketStats'
  | 'compareListingsOrBreeds'
  | 'searchVerifiedBreeders'
  | 'retrievePlatformKnowledge'
  | 'getAccountSummary';

export interface AiToolDefinition {
  id: AiReadOnlyToolId;
  geminiName: string;
  access: 'public' | 'auth';
  description: string;
  mutating: false;
}

/** Central read-only tool catalog (006B). */
export const AI_READ_ONLY_TOOLS: AiToolDefinition[] = [
  {
    id: 'searchPublishedListings',
    geminiName: 'searchPublishedListings',
    access: 'public',
    description: 'Search published marketplace listings with Saudi filters.',
    mutating: false,
  },
  {
    id: 'getBreedPriceGuides',
    geminiName: 'getBreedPriceGuides',
    access: 'public',
    description: 'Indicative breed price guides from catalog.',
    mutating: false,
  },
  {
    id: 'getMarketStats',
    geminiName: 'getMarketStats',
    access: 'public',
    description: 'Live min/median/avg/max from published listings only.',
    mutating: false,
  },
  {
    id: 'compareListingsOrBreeds',
    geminiName: 'compareListingsOrBreeds',
    access: 'public',
    description: 'Compare listings or breeds using published data.',
    mutating: false,
  },
  {
    id: 'searchVerifiedBreeders',
    geminiName: 'searchVerifiedBreeders',
    access: 'public',
    description: 'List verified breeders matching city or specialty (public profile fields only).',
    mutating: false,
  },
  {
    id: 'retrievePlatformKnowledge',
    geminiName: 'retrievePlatformKnowledge',
    access: 'public',
    description: 'Retrieve RIFAD platform help snippets (routes, calculators, policies).',
    mutating: false,
  },
  {
    id: 'getAccountSummary',
    geminiName: 'getAccountSummary',
    access: 'auth',
    description: 'Signed-in user listing counts and dashboard pointers only.',
    mutating: false,
  },
];

const TOOL_SET = new Set(AI_READ_ONLY_TOOLS.map((t) => t.id));

export function isRegisteredReadOnlyTool(name: string): name is AiReadOnlyToolId {
  return TOOL_SET.has(name as AiReadOnlyToolId);
}

export function listToolIdsForCaller(isAuthenticated: boolean): AiReadOnlyToolId[] {
  return AI_READ_ONLY_TOOLS.filter((t) => t.access === 'public' || isAuthenticated).map((t) => t.id);
}