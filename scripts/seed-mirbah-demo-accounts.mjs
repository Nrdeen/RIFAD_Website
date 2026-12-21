/**
 * Idempotent demo accounts for client meetings. Writes ONLY new usr_mirbah_demo_* users.
 * Run while dev server is STOPPED (data/.store.lock free).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const LOCK_PATH = path.join(DATA_DIR, '.store.lock');

export const DEMO = {
  seller: {
    id: 'usr_mirbah_demo_seller',
    phone: '0598880101',
    name: 'مراح تجريبي — فهد العتيبي',
    role: 'seller',
    password: 'MirbahDemo2025!Seller',
    displayName: 'مزارع تجريبي للعروض',
    city: 'الرياض',
    regionId: 'reg_riyadh',
  },
  buyer: {
    id: 'usr_mirbah_demo_buyer',
    phone: '0598880102',
    name: 'مشتري تجريبي — خالد الشمري',
    role: 'buyer',
    password: 'MirbahDemo2025!Buyer',
  },
  admin: {
    id: 'usr_mirbah_demo_admin',
    phone: '0598880103',
    name: 'مشرف تجريبي — نورة الإدارة',
    role: 'admin',
    password: 'MirbahDemo2025!Admin',
  },
  /** Outside launch promo — used to prove 1% commission (e.g. 1400 → 14 SAR). */
  npromoSeller: {
    id: 'usr_mirbah_npromo_seller',
    phone: '0598880204',
    name: 'بائع تجريبي — عمولة فعلية',
    role: 'seller',
    password: 'MirbahDemo2025!Commission',
    displayName: 'مزارع تجريبي (بدون عرض إطلاق)',
    city: 'بريدة',
    regionId: 'reg_qassim',
  },
};

async function hashPassword(password) {
  const { hashPassword } = await import('../server/auth/password.ts');
  return hashPassword(password);
}

function backupStore() {
  const backups = path.join(DATA_DIR, 'backups');
  fs.mkdirSync(backups, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  fs.copyFileSync(STORE_PATH, path.join(backups, `store.pre-mirbah-demo-${stamp}.json`));
}

async function main() {
  if (fs.existsSync(LOCK_PATH)) {
    console.error('STORE_LOCKED: stop npm run dev before seeding demo accounts.');
    process.exit(2);
  }
  if (!fs.existsSync(STORE_PATH)) {
    console.error('Missing store.json — start server once first.');
    process.exit(2);
  }
  backupStore();
  const store = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
  store.users = store.users || [];
  store.credentials = store.credentials || [];
  store.sellers = store.sellers || [];

  const now = new Date().toISOString();
  let changed = false;

  for (const [key, spec] of Object.entries(DEMO)) {
    const createdAt =
      key === 'npromoSeller'
        ? new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString()
        : now;
  const isSellerProfile = key === 'seller' || key === 'npromoSeller';
    const existing = store.users.find((u) => u.id === spec.id || u.phone === spec.phone);
    if (existing) {
      if (key === 'npromoSeller' && existing.createdAt !== createdAt) {
        existing.createdAt = createdAt;
        changed = true;
      }
      continue;
    }
    store.users.push({
      id: spec.id,
      phone: spec.phone,
      email: `${spec.id}@demo.mirbah.local`,
      name: spec.name,
      role: spec.role,
      status: 'active',
      createdAt,
      phoneVerifiedAt: null,
      isDemo: true,
    });
    store.credentials.push({
      userId: spec.id,
      passwordHash: await hashPassword(spec.password),
      updatedAt: now,
    });
  if (isSellerProfile && !store.sellers.some((s) => s.userId === spec.id)) {
      store.sellers.push({
        userId: spec.id,
        displayName: spec.displayName,
        bio:
          key === 'npromoSeller'
            ? 'حساب تجريبي لعرض عمولة 1% (خارج عرض الإطلاق) — ليس تجارة حقيقية.'
            : 'حساب عرض تجريبي للعميل — لا يُستخدم في الإنتاج.',
        regionId: spec.regionId,
        city: spec.city,
        verificationStatus: 'Verified',
        verifiedAt: now,
        yearsExperience: 5,
        specialty: 'نعيمي',
        rating: 4.9,
        ratingCount: 0,
        totalSales: 0,
        contactAvailable: true,
      });
    }
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
    console.log('DEMO_ACCOUNTS_SEEDED');
  } else {
    console.log('DEMO_ACCOUNTS_ALREADY_PRESENT');
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}