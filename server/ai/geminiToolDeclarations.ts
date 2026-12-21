import { FunctionDeclaration, Type } from '@google/genai';
import { listToolIdsForCaller, type AiReadOnlyToolId } from './tools/registry';

export const searchPublishedListingsDeclaration: FunctionDeclaration = {
  name: 'searchPublishedListings',
  description:
    'Search currently published Saudi livestock marketplace listings with optional breed, region, city, price range, sex, vaccination, and sorting filters. Also call after visually inspecting a livestock photo to find similar marketplace offers.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: { type: Type.STRING, description: 'Free-text Saudi dialect search hint.' },
      breed: { type: Type.STRING, description: 'Saudi livestock breed name.' },
      region: { type: Type.STRING, description: 'Saudi region name.' },
      city: { type: Type.STRING, description: 'City name.' },
      minPrice: { type: Type.NUMBER, description: 'Minimum price in SAR.' },
      maxPrice: { type: Type.NUMBER, description: 'Maximum price in SAR.' },
      sex: { type: Type.STRING, description: 'ذكر, أنثى, or قطيع مختلط.' },
      vaccinatedOnly: { type: Type.BOOLEAN },
      negotiableOnly: { type: Type.BOOLEAN },
      sort: { type: Type.STRING, description: 'newest, price_asc, price_desc, or most_liked.' },
      limit: { type: Type.INTEGER, description: '1 to 4 listings.' },
    },
  },
};

export const getBreedPriceGuidesDeclaration: FunctionDeclaration = {
  name: 'getBreedPriceGuides',
  description: 'Indicative Saudi market price guides and breed details.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      breed: { type: Type.STRING },
      breeds: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
  },
};

export const getMarketStatsDeclaration: FunctionDeclaration = {
  name: 'getMarketStats',
  description: 'Statistics from published listings only (count, min, max, average, median SAR).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      breed: { type: Type.STRING },
      region: { type: Type.STRING },
    },
  },
};

export const compareListingsOrBreedsDeclaration: FunctionDeclaration = {
  name: 'compareListingsOrBreeds',
  description: 'Compare published listings or indicative breed guides.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      listingIds: { type: Type.ARRAY, items: { type: Type.STRING } },
      breed: { type: Type.STRING },
      breeds: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
  },
};

export const searchVerifiedBreedersDeclaration: FunctionDeclaration = {
  name: 'searchVerifiedBreeders',
  description: 'List verified breeders by city or specialty (public profile fields only).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: { type: Type.STRING, description: 'City, region, or specialty hint.' },
      city: { type: Type.STRING },
      limit: { type: Type.INTEGER, description: '1 to 8 breeders.' },
    },
  },
};

export const retrievePlatformKnowledgeDeclaration: FunctionDeclaration = {
  name: 'retrievePlatformKnowledge',
  description: 'Retrieve RIFAD platform help snippets: routes, calculators, policies.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: { type: Type.STRING, description: 'User question about how the platform works.' },
    },
    required: ['query'],
  },
};

export const getAccountSummaryDeclaration: FunctionDeclaration = {
  name: 'getAccountSummary',
  description: 'Signed-in user listing counts and dashboard pointers only (never other users).',
  parameters: { type: Type.OBJECT, properties: {} },
};

const DECLARATION_BY_ID: Record<AiReadOnlyToolId, FunctionDeclaration> = {
  searchPublishedListings: searchPublishedListingsDeclaration,
  getBreedPriceGuides: getBreedPriceGuidesDeclaration,
  getMarketStats: getMarketStatsDeclaration,
  compareListingsOrBreeds: compareListingsOrBreedsDeclaration,
  searchVerifiedBreeders: searchVerifiedBreedersDeclaration,
  retrievePlatformKnowledge: retrievePlatformKnowledgeDeclaration,
  getAccountSummary: getAccountSummaryDeclaration,
};

export function buildGeminiToolBundle(isAuthenticated: boolean): { functionDeclarations: FunctionDeclaration[] }[] {
  const ids = listToolIdsForCaller(isAuthenticated);
  return [{ functionDeclarations: ids.map((id) => DECLARATION_BY_ID[id]) }];
}