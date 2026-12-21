/**
 * RIFAD RIPP-45 — one-shot business data cleanup (JSON store).
 * Run: node scripts/rifad-business-data-cleanup.mjs [--dry-run]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

const OWNER_USER_ID = 'usr_4ddd425b';
const DEMO_LISTING_ID = 'lst_rifad_platform_demo';
const DRY_RUN = process.argv.includes('--dry-run');

const IMG_NAIMI = '/src/assets/images/breed_naimi_sheep_1794608169331.jpg';

function readJson(p, fallback) {
  if (!fs.existsSync(p)) return fallback;
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

function writeJson(p, data) {
  if (DRY_RUN) return;
  const tmp = `${p}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmp, p);
}

function auditLine(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

const before = readJson(STORE_PATH, null);
if (!before) throw new Error('store.json missing');

const countsBefore = {};
for (const key of Object.keys(before)) {
  const v = before[key];
  if (Array.isArray(v)) countsBefore[key] = v.length;
  else if (v && typeof v === 'object') countsBefore[key] = Object.keys(v).length;
}

const ownerUser = before.users.find((u) => u.id === OWNER_USER_ID);
if (!ownerUser || ownerUser.username !== 'khaled.admin') {
  throw new Error('khaled.admin user missing or id mismatch — abort');
}
const ownerCred = before.credentials.find((c) => c.userId === OWNER_USER_ID);
if (!ownerCred?.passwordHash) {
  throw new Error('khaled.admin credential hash missing — abort');
}

const now = new Date().toISOString();
const demoListing = {
  id: DEMO_LISTING_ID,
  sellerId: OWNER_USER_ID,
  categoryId: 'cat_sheep',
  subCategoryId: 'sub_slaughter',
  breedId: 'brd_naimi',
  regionId: 'reg_riyadh',
  city: 'الرياض — عرض تجريبي',
  title: 'نعيمي تجريبي — عرض المنصة | RIFAD Platform Demo',
  slug: 'rifad-platform-demo-listing',
  description:
    '【AR】إعلان تجريبي لعرض شكل الإعلان على منصة رِفاد. السعر للعرض فقط (1٬500 ريال). ليس للبيع الفعلي — يُعطّل التواصل والعروض والتفاوض.\n\n【EN】Sample listing to showcase RIFAD listing layout. Display price 1,500 SAR only. Not for real sale — contact, offers, and negotiation are disabled.',
  priceAmount: 1500,
  expectedPrice: null,
  currency: 'SAR',
  sex: 'ذكر',
  ageMonths: 10,
  weightKg: 42,
  quantity: 1,
  isNegotiable: false,
  allowPriceOffers: false,
  vaccinated: true,
  status: 'Published',
  publishedAt: now,
  createdAt: now,
  updatedAt: now,
  isFeatured: false,
  commissionPledgeAccepted: true,
  featuredRequested: false,
  likesCount: 0,
  viewsCount: 0,
  images: [{ id: 'img_rifad_demo_1', url: IMG_NAIMI, position: 1 }],
};

const platformSeller = {
  userId: OWNER_USER_ID,
  displayName: 'رفاد — عرض المنصة',
  bio: 'إعلان تجريبي مملوك للمنصة لعرض تجربة التصفح فقط.',
  regionId: 'reg_riyadh',
  city: 'الرياض',
  phone: null,
  whatsapp: null,
  verificationStatus: 'None',
  verifiedAt: null,
  verificationNote: null,
  verificationRequestedAt: null,
  verificationReviewedAt: null,
  yearsExperience: 0,
  specialty: null,
  rating: 0,
  ratingCount: 0,
  totalSales: 0,
};

const cleaned = {
  users: [ownerUser],
  sellers: [platformSeller],
  categories: before.categories,
  breeds: before.breeds,
  regions: before.regions,
  listings: [demoListing],
  favorites: {},
  likes: {},
  likeNotificationHistory: {},
  conversations: [],
  priceOffers: [],
  notifications: [],
  sellerReviews: [],
  reports: [],
  indicativePrices: before.indicativePrices,
  articles: before.articles,
  faqs: before.faqs,
  auditLogs: [],
  comments: [],
  media: [],
  commissionSettings: before.commissionSettings,
  commissionRecords: [],
  credentials: [ownerCred],
  sessions: (before.sessions || []).filter((s) => s.userId === OWNER_USER_ID),
  googleIdentities: (before.googleIdentities || []).filter((g) => g.userId === OWNER_USER_ID),
};

writeJson(STORE_PATH, cleaned);

// Auxiliary stores — synthetic / disposable
writeJson(path.join(DATA_DIR, 'admin-ai-conversations.json'), { conversations: [] });
writeJson(path.join(DATA_DIR, 'ai-conversations.json'), []);
writeJson(path.join(DATA_DIR, 'inquiries.json'), []);

// Newsletter: preserve (owner test signups — uncertain/genuine)
const newsletterPath = path.join(DATA_DIR, 'newsletter-subscribers.json');
if (!fs.existsSync(newsletterPath)) {
  writeJson(newsletterPath, []);
}

// Remove junk temp AI files
if (!DRY_RUN) {
  for (const name of fs.readdirSync(DATA_DIR)) {
    if (name.startsWith('admin-ai-conversations.json.') && name.endsWith('.tmp')) {
      fs.rmSync(path.join(DATA_DIR, name), { force: true });
    }
  }
}

// Orphan uploads cleanup (no media refs remain)
const uploadsDir = path.join(DATA_DIR, 'uploads');
let uploadsRemoved = 0;
if (!DRY_RUN && fs.existsSync(uploadsDir)) {
  for (const name of fs.readdirSync(uploadsDir)) {
    const full = path.join(uploadsDir, name);
    if (fs.statSync(full).isFile()) {
      fs.rmSync(full, { force: true });
      uploadsRemoved++;
    }
  }
}

const countsAfter = {};
for (const key of Object.keys(cleaned)) {
  const v = cleaned[key];
  if (Array.isArray(v)) countsAfter[key] = v.length;
  else if (v && typeof v === 'object') countsAfter[key] = Object.keys(v).length;
}

auditLine({
  event: 'rifad_business_data_cleanup',
  dryRun: DRY_RUN,
  ownerUserId: OWNER_USER_ID,
  demoListingId: DEMO_LISTING_ID,
  countsBefore,
  countsAfter,
  uploadsRemoved,
  newsletterPreserved: true,
  enterpriseSecurityUntouched: true,
});