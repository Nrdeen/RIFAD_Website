/**
 * Bulk listing seed on disposable PG (no full JSON migrate). Requires catalog + synth seller present.
 */
import { hashPassword } from '../server/auth/password';
import { resolvePostgresConfigFromEnv } from '../server/config';
import { buildListingNormalizedColumns } from '../server/db/arabicSearch';
import { createDb, createPgPool, verifyDatabaseStartup } from '../server/db/client';
import { listings, sellerProfiles, userCredentials, users } from '../server/db/schema';
import { sql as dsql } from 'drizzle-orm';

const count = Number(process.env.RIFAD015A_LISTING_COUNT || '0');
const prefix = process.env.RIFAD015A_LISTING_PREFIX || 'lst_015a_';
const sellerId = process.env.RIFAD015A_SELLER_ID || 'usr_mirbah_npromo_seller';

if (!Number.isFinite(count) || count <= 0) {
  console.error('RIFAD015A_LISTING_COUNT required');
  process.exit(2);
}

const pgCfg = resolvePostgresConfigFromEnv(process.env, false);
if (!pgCfg) {
  console.error(JSON.stringify({ ok: false, error: 'postgres_config_missing' }));
  process.exit(4);
}
const pool = createPgPool(pgCfg);
await verifyDatabaseStartup(pool);
const db = createDb(pool);

async function ensureSynthSeller() {
  const existing = await db.execute(dsql`select id from users where id = ${sellerId} limit 1`);
  if (existing.rows.length) return;
  const now = new Date();
  const pass = await hashPassword('MirbahDemo2025!Commission');
  await db.insert(users).values({
    id: sellerId,
    phone: '0598880204',
    email: 'npromo@example.invalid',
    name: 'Synthetic Npromo Seller',
    role: 'seller',
    status: 'active',
    isDemo: false,
    phoneVerifiedAt: now,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(userCredentials).values({
    userId: sellerId,
    passwordHash: pass,
    updatedAt: now,
  });
  await db.insert(sellerProfiles).values({
    userId: sellerId,
    displayName: 'مزارع تجريبي',
    bio: 'RIFAD-015A load seller',
    regionId: regionId,
    city: 'بريدة',
    phone: '0598880204',
    whatsapp: '0598880204',
    verificationStatus: 'Verified',
    verifiedAt: now,
    yearsExperience: 3,
    specialty: 'نعيمي',
    rating: '4.5',
    ratingCount: 1,
    totalSales: 1,
    createdAt: now,
    updatedAt: now,
  });
}

let regionId = 'reg_qassim';

const cat = await db.execute(dsql`select id from categories limit 1`);
const breed = await db.execute(dsql`select id from breeds limit 1`);
const region = await db.execute(dsql`select id from regions limit 1`);
const categoryId = String(cat.rows[0]?.id || 'cat_sheep');
const breedId = String(breed.rows[0]?.id || 'brd_naimi');
regionId = String(region.rows[0]?.id || 'reg_qassim');

await ensureSynthSeller();

await db.execute(dsql`delete from listings where id like ${prefix + '%'}`);

const batch = 400;
let inserted = 0;
const now = Date.now();
for (let start = 0; start < count; start += batch) {
  const rows = [];
  for (let i = start; i < Math.min(count, start + batch); i++) {
    const id = `${prefix}${i}`;
    const publishedAt = new Date(now - i * 45_000);
    const title = `PG load ${i} نعيمي`;
    const norm = buildListingNormalizedColumns({ title, description: 'synthetic', city: 'بريدة' });
    rows.push({
      id,
      sellerId,
      categoryId,
      subCategoryId: null,
      breedId,
      regionId,
      city: 'بريدة',
      cityNorm: norm.cityNorm || 'بريدة',
      title,
      slug: `pg-load-${i}`,
      description: 'RIFAD-015A synthetic listing',
      searchDoc: norm.searchDoc || title,
      priceAmount: String(1200 + (i % 400)),
      currency: 'SAR',
      sex: 'ذكر',
      ageMonths: 8,
      weightKg: '45',
      quantity: 1,
      isNegotiable: false,
      allowPriceOffers: false,
      vaccinated: true,
      status: 'Published',
      isFeatured: false,
      commissionPledgeAccepted: true,
      featuredRequested: false,
      likesCount: 0,
      viewsCount: 0,
      publishedAt,
      createdAt: publishedAt,
      updatedAt: publishedAt,
    });
  }
  await db.insert(listings).values(rows);
  inserted += rows.length;
}

await pool.end();
console.log(JSON.stringify({ ok: true, inserted, prefix, sellerId }, null, 2));