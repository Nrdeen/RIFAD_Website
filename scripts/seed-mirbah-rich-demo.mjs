/**
 * Rich demo marketplace data (listings, chats, sowm, reviews) — demo ids only.
 * Run with dev server STOPPED after seed-mirbah-demo-accounts.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { DEMO } from './seed-mirbah-demo-accounts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const LOCK_PATH = path.join(DATA_DIR, '.store.lock');

const DEMO_TAG = '[عرض مِرباح]';
const IMG = '/src/assets/images/breed_naimi_sheep_1794608169331.jpg';
const IMG2 = '/src/assets/images/breed_najdi_sheep_1794608169810.jpg';

function id(prefix) {
  return `${prefix}_${randomBytes(3).toString('hex')}`;
}

function slugify(title, n) {
  return `mirbah-demo-${n}-${randomBytes(2).toString('hex')}`;
}

function backupStore() {
  const backups = path.join(DATA_DIR, 'backups');
  fs.mkdirSync(backups, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  fs.copyFileSync(STORE_PATH, path.join(backups, `store.pre-mirbah-rich-${stamp}.json`));
}

const BREEDERS = [
  { userKey: 'seller', specialty: 'نعيمي' },
  { userKey: 'npromoSeller', specialty: 'نجدي' },
];

const LISTING_SPECS = [
  { breedId: 'brd_naimi', regionId: 'reg_riyadh', city: 'الرياض', price: 1500, status: 'Published', featured: true, seller: 'seller' },
  { breedId: 'brd_najdi', regionId: 'reg_qassim', city: 'بريدة', price: 2200, status: 'Published', featured: false, seller: 'npromoSeller' },
  { breedId: 'brd_harri', regionId: 'reg_makkah', city: 'جدة', price: 980, status: 'Pending', featured: false, seller: 'seller' },
  { breedId: 'brd_naimi', regionId: 'reg_riyadh', city: 'الخرج', price: 1750, status: 'Rejected', featured: false, seller: 'seller' },
  { breedId: 'brd_awassi', regionId: 'reg_eastern', city: 'الدمام', price: 3200, status: 'Sold', featured: false, seller: 'npromoSeller' },
  { breedId: 'brd_naimi', regionId: 'reg_riyadh', city: 'المزاحمية', price: 1400, status: 'Published', featured: true, seller: 'npromoSeller', markForCommissionDemo: true },
  { breedId: 'brd_harri', regionId: 'reg_madinah', city: 'ينبع', price: 1100, status: 'Published', featured: false, seller: 'seller' },
  { breedId: 'brd_najdi', regionId: 'reg_qassim', city: 'عنيزة', price: 2600, status: 'Published', featured: false, seller: 'npromoSeller' },
  { breedId: 'brd_naimi', regionId: 'reg_riyadh', city: 'الرياض', price: 1650, status: 'Pending', featured: false, seller: 'npromoSeller' },
  { breedId: 'brd_awassi', regionId: 'reg_asir', city: 'أبها', price: 890, status: 'Published', featured: false, seller: 'seller' },
  { breedId: 'brd_naimi', regionId: 'reg_tabuk', city: 'تبوك', price: 1320, status: 'Published', featured: false, seller: 'seller' },
  { breedId: 'brd_harri', regionId: 'reg_makkah', city: 'الطائف', price: 1050, status: 'Published', featured: false, seller: 'npromoSeller' },
  { breedId: 'brd_najdi', regionId: 'reg_qassim', city: 'بريدة', price: 2100, status: 'Published', featured: true, seller: 'seller' },
  { breedId: 'brd_naimi', regionId: 'reg_riyadh', city: 'الدرعية', price: 1880, status: 'Published', featured: false, seller: 'seller' },
  { breedId: 'brd_awassi', regionId: 'reg_eastern', city: 'الأحساء', price: 750, status: 'Sold', featured: false, seller: 'seller' },
  { breedId: 'brd_harri', regionId: 'reg_najran', city: 'نجران', price: 990, status: 'Published', featured: false, seller: 'npromoSeller' },
  { breedId: 'brd_naimi', regionId: 'reg_riyadh', city: 'الرياض', price: 1555, status: 'Published', featured: false, seller: 'npromoSeller' },
  { breedId: 'brd_najdi', regionId: 'reg_hail', city: 'حائل', price: 2400, status: 'Published', featured: false, seller: 'seller' },
  { breedId: 'brd_naimi', regionId: 'reg_riyadh', city: 'الزلفي', price: 1420, status: 'Published', featured: false, seller: 'seller' },
  { breedId: 'brd_harri', regionId: 'reg_makkah', city: 'مكة', price: 1150, status: 'Pending', featured: false, seller: 'seller' },
  { breedId: 'brd_awassi', regionId: 'reg_jazan', city: 'جازان', price: 680, status: 'Published', featured: false, seller: 'npromoSeller' },
  { breedId: 'brd_naimi', regionId: 'reg_riyadh', city: 'الرياض', price: 1780, status: 'Published', featured: true, seller: 'npromoSeller' },
  { breedId: 'brd_najdi', regionId: 'reg_qassim', city: 'الرس', price: 2050, status: 'Published', featured: false, seller: 'seller' },
  { breedId: 'brd_harri', regionId: 'reg_baha', city: 'الباحة', price: 920, status: 'Rejected', featured: false, seller: 'npromoSeller' },
];

function sellerId(key) {
  return DEMO[key].id;
}

function ensureNpromoPriorSales(store, now) {
  const sid = DEMO.npromoSeller.id;
  store.commissionRecords = store.commissionRecords || [];
  const existing = store.commissionRecords.filter(
    (r) => r.sellerId === sid && r.kind === 'sale_commission' && r.soldViaPlatform
  );
  let need = 2 - existing.length;
  if (need <= 0) return;
  for (let i = 0; i < need; i++) {
    store.commissionRecords.push({
      id: id('comm'),
      kind: 'sale_commission',
      listingId: id('lst_hist'),
      listingTitle: `${DEMO_TAG} بيع تجريبي سابق ${i + 1}`,
      sellerId: sid,
      sellerName: DEMO.npromoSeller.name,
      soldViaPlatform: true,
      saleAmountSar: 1000,
      ratePercent: 0,
      commissionAmountSar: 0,
      isExempt: true,
      exemptionReason: i === 0 ? 'promo_free_listings' : 'promo_free_listings',
      status: 'exempt',
      transferReference: null,
      payerName: null,
      transferAmountSar: null,
      transferNote: null,
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
      createdAt: now,
      updatedAt: now,
    });
  }
}

async function main() {
  if (fs.existsSync(LOCK_PATH)) {
    console.error('STORE_LOCKED: stop npm run dev before rich demo seed.');
    process.exit(2);
  }
  backupStore();
  const store = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
  const now = new Date().toISOString();
  store.listings = store.listings || [];
  store.priceOffers = store.priceOffers || [];
  store.conversations = store.conversations || [];
  store.notifications = store.notifications || [];
  store.favorites = store.favorites || [];
  store.likes = store.likes || [];
  store.sellerReviews = store.sellerReviews || [];
  store.sellers = store.sellers || [];

  for (const b of BREEDERS) {
    const spec = DEMO[b.userKey];
    const row = store.sellers.find((s) => s.userId === spec.id);
    if (row) {
      row.bio = row.bio?.includes(DEMO_TAG) ? row.bio : `${DEMO_TAG} ${row.bio || ''}`.trim();
      row.specialty = b.specialty;
    }
  }

  ensureNpromoPriorSales(store, now);

  const demoListingPrefix = 'lst_mirbah_rich_';
  let added = 0;
  LISTING_SPECS.forEach((spec, idx) => {
    const listingId = `${demoListingPrefix}${String(idx + 1).padStart(2, '0')}`;
    if (store.listings.some((l) => l.id === listingId)) return;
    const seller = sellerId(spec.seller);
    const title = `${DEMO_TAG} ${spec.breedId === 'brd_naimi' ? 'نعيمي' : 'مواشي'} — ${spec.city} (${spec.status})`;
    const base = {
      id: listingId,
      sellerId: seller,
      categoryId: 'cat_sheep',
      subCategoryId: 'sub_slaughter',
      breedId: spec.breedId,
      regionId: spec.regionId,
      city: spec.city,
      title,
      slug: slugify(title, idx + 1),
      description: 'بيانات عرض تجريبي للعميل — الأسعار استرشادية وليست سوقاً رسمياً.',
      priceAmount: spec.price,
      currency: 'SAR',
      sex: 'ذكر',
      ageMonths: 6 + (idx % 8),
      weightKg: 40 + (idx % 10),
      quantity: 1 + (idx % 3),
      isNegotiable: true,
      allowPriceOffers: spec.status === 'Published',
      vaccinated: true,
      status: spec.status,
      createdAt: now,
      updatedAt: now,
      isFeatured: Boolean(spec.featured),
      isDemo: true,
      images: [{ id: id('img'), url: idx % 2 ? IMG : IMG2, position: 1 }],
      viewsCount: 3 + idx,
    };
    if (spec.status === 'Published' || spec.status === 'Sold') {
      base.publishedAt = now;
    }
    if (spec.status === 'Sold') {
      base.soldAt = now;
      base.soldViaPlatform = true;
      base.saleAmountSar = spec.price;
    }
    store.listings.push(base);
    added++;
  });

  const sowmListing = store.listings.find((l) => l.id === 'lst_mirbah_rich_02') || store.listings.find((l) => l.title?.includes(DEMO_TAG) && l.status === 'Published');
  if (sowmListing && !store.priceOffers.some((o) => o.listingId === sowmListing.id && o.status === 'accepted')) {
    store.priceOffers.push({
      id: id('off'),
      listingId: sowmListing.id,
      buyerId: DEMO.buyer.id,
      buyerName: DEMO.buyer.name,
      sellerId: sowmListing.sellerId,
      offeredPrice: Math.round(sowmListing.priceAmount * 0.9),
      quantity: 1,
      note: `${DEMO_TAG} سوم مقبول للعرض`,
      status: 'accepted',
      createdAt: now,
      updatedAt: now,
    });
    store.priceOffers.push({
      id: id('off'),
      listingId: sowmListing.id,
      buyerId: DEMO.buyer.id,
      buyerName: DEMO.buyer.name,
      sellerId: sowmListing.sellerId,
      offeredPrice: Math.round(sowmListing.priceAmount * 0.85),
      quantity: 1,
      note: `${DEMO_TAG} سوم مرفوض للعرض`,
      status: 'rejected',
      createdAt: now,
      updatedAt: now,
    });
    store.priceOffers.push({
      id: id('off'),
      listingId: sowmListing.id,
      buyerId: DEMO.buyer.id,
      buyerName: DEMO.buyer.name,
      sellerId: sowmListing.sellerId,
      offeredPrice: Math.round(sowmListing.priceAmount * 0.88),
      quantity: 1,
      note: `${DEMO_TAG} سوم قيد الانتظار`,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    });
  }

  if (!store.conversations.some((c) => c.listingId?.startsWith('lst_mirbah_rich'))) {
    const chatListing = store.listings.find((l) => l.id === 'lst_mirbah_rich_07') || sowmListing;
    if (chatListing) {
      const convId = 'conv_mirbah_rich_demo';
      store.conversations.push({
        id: convId,
        listingId: chatListing.id,
        buyerId: DEMO.buyer.id,
        sellerId: chatListing.sellerId,
        updatedAt: now,
        readAtByUserId: { [DEMO.buyer.id]: now },
        messages: [
          {
            id: id('msg'),
            conversationId: convId,
            senderId: DEMO.buyer.id,
            body: 'مرحباً، هل العرض التجريبي متاح؟',
            createdAt: now,
          },
          {
            id: id('msg'),
            conversationId: convId,
            senderId: chatListing.sellerId,
            body: 'نعم، هذا حساب عرض للعميل فقط.',
            createdAt: now,
          },
        ],
      });
    }
  }

  const pub = store.listings.filter((l) => l.id?.startsWith('lst_mirbah_rich') && l.status === 'Published').slice(0, 4);
  if (!store.favorites || Array.isArray(store.favorites)) {
    store.favorites = store.favorites && Array.isArray(store.favorites) ? {} : store.favorites || {};
  }
  if (typeof store.favorites !== 'object') store.favorites = {};
  const favIds = new Set(store.favorites[DEMO.buyer.id] || []);
  for (const l of pub.slice(0, 2)) favIds.add(l.id);
  store.favorites[DEMO.buyer.id] = [...favIds];

  if (!store.likes || typeof store.likes !== 'object' || Array.isArray(store.likes)) {
    store.likes = {};
  }
  for (const l of pub) {
    const users = new Set(store.likes[l.id] || []);
    users.add(DEMO.buyer.id);
    store.likes[l.id] = [...users];
  }

  if (!store.sellerReviews.some((r) => r.sellerId === DEMO.seller.id && r.comment?.includes(DEMO_TAG))) {
    store.sellerReviews.push({
      id: id('rev'),
      sellerId: DEMO.seller.id,
      buyerId: DEMO.buyer.id,
      buyerName: DEMO.buyer.name,
      rating: 5,
      comment: `${DEMO_TAG} تجربة عرض ممتازة — بيانات تجريبية.`,
      createdAt: now,
    });
  }

  if (!store.notifications.some((n) => n.title?.includes(DEMO_TAG))) {
    store.notifications.push({
      id: id('ntf'),
      userId: DEMO.seller.id,
      title: `${DEMO_TAG} إشعار تجريبي`,
      body: 'هذا إشعار للعرض على العميل وليس معاملة حقيقية.',
      href: '/dashboard/notifications',
      readAt: null,
      createdAt: now,
    });
    store.notifications.push({
      id: id('ntf'),
      userId: DEMO.buyer.id,
      title: `${DEMO_TAG} رسالة جديدة`,
      body: 'محادثة تجريبية جاهزة للعرض.',
      href: '/dashboard/messages',
      readAt: now,
      createdAt: now,
    });
  }

  fs.writeFileSync(STORE_PATH, JSON.stringify(store), 'utf8');
  console.log(
    JSON.stringify({
      ok: true,
      listingsAdded: added,
      demoListings: store.listings.filter((l) => l.id?.startsWith('lst_mirbah_rich')).length,
      npromoPriorSales: store.commissionRecords.filter(
        (r) => r.sellerId === DEMO.npromoSeller.id && r.soldViaPlatform
      ).length,
    })
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});