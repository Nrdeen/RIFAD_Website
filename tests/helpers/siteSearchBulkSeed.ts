import fs from 'node:fs';
import path from 'node:path';
import { loadStore } from '../../server/domain/marketplace.ts';
import { buildListingNormalizedColumns } from '../../server/db/arabicSearch.ts';
import { assertIsolatedDataDir } from './isolatedMirbahHarness.ts';

const MARKER_AR = 'زخز009أفريد';
const MARKER_EN = 'rifad009a-legacy-needle';

export const SITE_SEARCH_STRESS_MARKER = MARKER_AR;

export interface SiteSearchBulkSeedOptions {
  fillerCount?: number;
  sellerId?: string;
}

/**
 * Inserts `fillerCount` newest published listings plus one older listing with a unique search marker.
 * Must run on isolated DATA_DIR before server start.
 */
export async function seedSiteSearchBulkListings(
  dataDir: string,
  opts: SiteSearchBulkSeedOptions = {}
): Promise<{ fillerCount: number; legacyListingId: string }> {
  assertIsolatedDataDir(dataDir);
  const storePath = path.join(dataDir, 'store.json');
  const paths = { dataDir, storePath, uploadsDir: path.join(dataDir, 'uploads') };
  const store = loadStore(paths);
  const sellerId = opts.sellerId || 'usr_mirbah_npromo_seller';
  const fillerCount = opts.fillerCount ?? 1600;
  const breed = store.breeds[0];
  const category = store.categories[0];
  const region = store.regions[0];
  const seller = store.sellers?.find((s) => s.userId === sellerId);
  const names = {
    breedName: breed?.name,
    categoryName: category?.name,
    regionName: region?.name,
    sellerDisplayName: seller?.displayName,
    sellerCity: seller?.city,
    sellerSpecialty: seller?.specialty,
    sellerVerified: seller?.verificationStatus === 'Verified',
  };

  store.listings = store.listings || [];
  const now = Date.now();
  for (let i = 0; i < fillerCount; i++) {
    const id = `lst_rifad009_fill_${i}`;
    const publishedAt = new Date(now - i * 60_000).toISOString();
    const title = `إعلان حشو رقم ${i} عادي`;
    const listing = {
      id,
      sellerId,
      categoryId: category?.id || 'cat_sheep',
      subCategoryId: 'sub_slaughter',
      breedId: breed?.id || 'brd_naimi',
      regionId: region?.id || 'reg_riyadh',
      city: 'الرياض',
      title,
      slug: `listing-fill-${i}`,
      description: 'حشو اختبار أداء',
      priceAmount: 1000 + (i % 50),
      currency: 'SAR',
      sex: 'ذكر',
      ageMonths: 6,
      weightKg: 40,
      quantity: 1,
      isNegotiable: false,
      allowPriceOffers: false,
      vaccinated: false,
      status: 'Published' as const,
      publishedAt,
      createdAt: publishedAt,
      updatedAt: publishedAt,
      isFeatured: false,
      commissionPledgeAccepted: true,
      featuredRequested: false,
      viewsCount: 0,
      images: [] as { id: string; url: string; position: number }[],
      ...buildListingNormalizedColumns(
        { id, title, description: 'حشو', city: 'الرياض', sex: 'ذكر' },
        names
      ),
    };
    store.listings.push(listing as never);
  }

  const legacyId = 'lst_rifad009_legacy_needle';
  const legacyPublished = new Date(now - 365 * 86_400_000).toISOString();
  const legacyTitle = `طليان ${MARKER_AR} ${MARKER_EN}`;
  const legacy = {
    id: legacyId,
    sellerId,
    categoryId: category?.id || 'cat_sheep',
    subCategoryId: 'sub_slaughter',
    breedId: breed?.id || 'brd_naimi',
    regionId: region?.id || 'reg_riyadh',
    city: 'حائل',
    title: legacyTitle,
    slug: 'listing-legacy-needle',
    description: `وصف يحتوي ${MARKER_AR}`,
    priceAmount: 2200,
    currency: 'SAR',
    sex: 'ذكر',
    ageMonths: 10,
    weightKg: 48,
    quantity: 2,
    isNegotiable: true,
    allowPriceOffers: true,
    vaccinated: true,
    status: 'Published' as const,
    publishedAt: legacyPublished,
    createdAt: legacyPublished,
    updatedAt: legacyPublished,
    isFeatured: false,
    commissionPledgeAccepted: true,
    featuredRequested: false,
    viewsCount: 1,
    images: [],
    ...buildListingNormalizedColumns(
      {
        id: legacyId,
        title: legacyTitle,
        description: `وصف يحتوي ${MARKER_AR}`,
        city: 'حائل',
        sex: 'ذكر',
        vaccinated: true,
        isNegotiable: true,
        allowPriceOffers: true,
      },
      names
    ),
  };
  store.listings.push(legacy as never);

  await fs.promises.mkdir(paths.uploadsDir, { recursive: true });
  await fs.promises.writeFile(storePath, JSON.stringify(store, null, 2), 'utf8');
  return { fillerCount, legacyListingId: legacyId };
}