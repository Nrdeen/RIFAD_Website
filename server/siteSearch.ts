import {
  listingMatchesSearchQuery,
  matchesNormalizedToken,
  normalizeArabicSearchText,
} from '../src/lib/listing-search';
import {
  trBreedName,
  trBreedOrigin,
  trCategoryDesc,
  trCategoryName,
  trCityName,
  trRegionName,
  trSellerSpecialty,
} from '../src/lib/bilingual';
import { OCCASION_DEFINITIONS } from '../src/lib/occasions';

/**
 * Max published listings hydrated after DB / in-memory **match** (UI shows top 6).
 * RIFAD-009A: must not truncate before predicates — repositories filter first, then limit.
 */
export const SITE_SEARCH_LISTING_FETCH_LIMIT = 120;

/** @deprecated use SITE_SEARCH_LISTING_FETCH_LIMIT */
export const SITE_SEARCH_PUBLISHED_SCAN_LIMIT = SITE_SEARCH_LISTING_FETCH_LIMIT;

export interface SiteSearchListingItem {
  id: string;
  title: string;
  city: string;
  regionName: string;
  breedName: string;
  categoryName: string;
  priceAmount: number;
  quantity: number;
  isFeatured: boolean;
  sellerName: string;
  sellerVerified: boolean;
  imageUrl: string | null;
}

export interface SiteSearchBreederItem {
  userId: string;
  displayName: string;
  city: string;
  regionName: string;
  specialty: string;
  verified: boolean;
  totalSales: number;
  rating: number;
}

export interface SiteSearchCatalogItem {
  id: string;
  kind: 'breed' | 'category' | 'occasion';
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  page: 'listings' | 'breeds' | 'occasions';
  listingFilters?: Record<string, string>;
  occasionSlug?: string;
}

export interface SiteSearchResourceItem {
  id: string;
  kind: 'tool' | 'page' | 'faq';
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  page: string;
}

export interface SiteSearchResult {
  query: string;
  total: number;
  counts: {
    listings: number;
    breeders: number;
    catalog: number;
    resources: number;
  };
  listings: SiteSearchListingItem[];
  breeders: SiteSearchBreederItem[];
  catalog: SiteSearchCatalogItem[];
  resources: SiteSearchResourceItem[];
}

interface StaticSiteEntry {
  id: string;
  kind: 'tool' | 'page';
  page: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  keywords: string;
}

const STATIC_SITE_ENTRIES: StaticSiteEntry[] = [
  {
    id: 'page-weights',
    kind: 'tool',
    page: 'weights',
    titleAr: 'حاسبة وزن المواشي والتصافي الذكية',
    titleEn: 'Smart Livestock Weight & Yield Calculator',
    subtitleAr: 'تقدير الوزن القائم واللحم الصافي والقيمة بالريال',
    subtitleEn: 'Estimate live weight, carcass yield & SAR value',
    keywords: 'حاسبة الوزن وزن المواشي التصافي اللحم الصافي شريط القياس كجم كيلو weight yield calculator carcass',
  },
  {
    id: 'page-gestation',
    kind: 'tool',
    page: 'gestation',
    titleAr: 'حاسبة مدة الحمل وموعد الولادة',
    titleEn: 'Livestock Gestation & Due Date Calculator',
    subtitleAr: 'جدول التلقيح والتحصينات وموعد الولادة للأغنام والماعز والإبل والأبقار',
    subtitleEn: 'Track pregnancy milestones & due dates for herds',
    keywords: 'حاسبة الحمل الولادة مدة الحمل التلقيح العشار الدفيع نعاج ماعز ابل ابقار gestation pregnancy due date',
  },
  {
    id: 'page-feast',
    kind: 'tool',
    page: 'feast',
    titleAr: 'حاسبة الولائم والمناسبات',
    titleEn: 'Feast & Headcount Calculator',
    subtitleAr: 'احسب عدد الذبائح المناسب لعدد ضيوفك ونوع الوليمة',
    subtitleEn: 'Calculate exact slaughter heads needed for guests',
    keywords: 'حاسبة الولائم عزيمة ضيافة عقيقة زواج ذبائح ضيوف وليمة feast calculator guests',
  },
  {
    id: 'page-transport',
    kind: 'tool',
    page: 'transport',
    titleAr: 'حاسبة تكلفة نقل المواشي',
    titleEn: 'Livestock Transport Estimator',
    subtitleAr: 'تقدير تكلفة الشحن والنقل بين مناطق ومدن المملكة',
    subtitleEn: 'Estimate livestock shipping costs across Saudi regions',
    keywords: 'حاسبة النقل نقل مواشي دينا شاحنة توصيل شحن بين المدن transport shipping estimator',
  },
  {
    id: 'page-feed',
    kind: 'tool',
    page: 'feed',
    titleAr: 'مخطط الأعلاف والقطيع',
    titleEn: 'Herd & Feed Ration Planner',
    subtitleAr: 'حساب كمية الشعير والبرسيم والتكلفة الشهرية للقطيع',
    subtitleEn: 'Plan daily feed rations & monthly barley/alfalfa costs',
    keywords: 'حاسبة العلف مخطط الاعلاف القطيع شعير برسيم تغذية تسمين feed ration planner barley alfalfa',
  },
  {
    id: 'page-commission',
    kind: 'tool',
    page: 'commission',
    titleAr: 'حاسبة وسداد الرسوم والعمولة (1%)',
    titleEn: 'Commission Calculator & IBAN Payment',
    subtitleAr: 'حساب عمولة البيع 1% وبيانات الحساب البنكي الرسمي',
    subtitleEn: 'Calculate 1% marketplace fee and official IBAN transfer details',
    keywords: 'العمولة الرسوم سداد ايبان تحويل بنكي 1% التزام السعي commission fee iban payment',
  },
  {
    id: 'page-breeds',
    kind: 'page',
    page: 'breeds',
    titleAr: 'مؤشر الأسعار الموسمي وأسعار السوق اليومية',
    titleEn: 'Seasonal & Daily Market Price Index',
    subtitleAr: 'متوسطات أسعار النعيمي والحري والنجدي والعارضي والإبل في المناطق',
    subtitleEn: 'Live market price averages across Saudi breeds & regions',
    keywords: 'مؤشر الاسعار اسعار السوق اليومية متوسط الاسعار السلالات سلالات المملكة price index market prices breeds',
  },
  {
    id: 'page-pricing',
    kind: 'page',
    page: 'pricing',
    titleAr: 'باقات المنصة والعضوية',
    titleEn: 'Membership Packages & Pricing',
    subtitleAr: 'اختر الباقة الأنسب لمراحك ومزرعتك الرقمية',
    subtitleEn: 'Choose the best membership plan for your ranch',
    keywords: 'الباقات باقاتنا باقات العضوية الاشتراك المزايا تمييز الاعلانات pricing packages plans subscription',
  },
  {
    id: 'page-breeders',
    kind: 'page',
    page: 'breeders',
    titleAr: 'دليل المربين الموثقين',
    titleEn: 'Verified Breeders Directory',
    subtitleAr: 'تصفح المربين المعتمدين وأصحاب المراحات في كافة المناطق',
    subtitleEn: 'Browse verified livestock breeders across KSA',
    keywords: 'دليل المربين مربين موثقين اصحاب الحلال المراحات مزارع breeders ranchers verified',
  },
  {
    id: 'page-services',
    kind: 'page',
    page: 'services',
    titleAr: 'الخدمات والأدوات المساندة للمربين',
    titleEn: 'Livestock Services & Smart Tools',
    subtitleAr: 'اطلب نقل مواشي أو فحص بيطري أو خدمات مساندة ميدانية',
    subtitleEn: 'Request livestock transport, vet inspection & field services',
    keywords: 'الخدمات ادوات المربين نقل فحص بيطري طلب خدمة services tools veterinary',
  },
  {
    id: 'page-add',
    kind: 'page',
    page: 'add',
    titleAr: 'أضف إعلانك في رِفاد',
    titleEn: 'Post a New Livestock Listing',
    subtitleAr: 'انشر عرضك بمواصفات دقيقة وصور واضحة للوصول المباشر للمشترين',
    subtitleEn: 'Publish your livestock listing directly to buyers',
    keywords: 'اضف اعلان نشر اعلان بيع مواشي عرض حلال post add listing sell',
  },
  {
    id: 'page-about',
    kind: 'page',
    page: 'about',
    titleAr: 'عن منصة رِفاد (من نحن)',
    titleEn: 'About RIFAD Marketplace',
    subtitleAr: 'بوابة رقمية سعودية تجمع المربين والمشترين في بيئة شفافة وموثوقة',
    subtitleEn: 'Learn about RIFAD Saudi digital livestock marketplace',
    keywords: 'من نحن عن رِفاد منصة رِفاد من هم الرؤية الرسالة about rifad us',
  },
  {
    id: 'page-how',
    kind: 'page',
    page: 'how',
    titleAr: 'كيف يعمل السوق؟',
    titleEn: 'How the Marketplace Works',
    subtitleAr: 'خطوات البيع والشراء المباشر والمعاينة الآمنة في رِفاد',
    subtitleEn: 'Buyer and seller workflow & safe direct inspection steps',
    keywords: 'كيف يعمل السوق طريقة البيع الشراء خطوات آلية العمل how it works workflow',
  },
  {
    id: 'page-help',
    kind: 'page',
    page: 'help',
    titleAr: 'مركز المساعدة والأسئلة الشائعة',
    titleEn: 'Help Center & FAQ',
    subtitleAr: 'إجابات الأسئلة المتكررة حول الحساب والإعلانات والتوثيق',
    subtitleEn: 'Frequently asked questions on accounts, listings & verification',
    keywords: 'مركز المساعدة الاسئلة الشائعة مساعدة استفسار دعم help faq questions',
  },
  {
    id: 'page-rules',
    kind: 'page',
    page: 'rules',
    titleAr: 'شروط النشر والمراجعة',
    titleEn: 'Listing Rules & Moderation',
    subtitleAr: 'ضوابط قبول الإعلانات والصور والبيانات الصادقة',
    subtitleEn: 'Guidelines and rules for publishing livestock listings',
    keywords: 'شروط النشر قوانين ضوابط الاعلانات المراجعة قواعد rules moderation policy',
  },
  {
    id: 'page-privacy',
    kind: 'page',
    page: 'privacy',
    titleAr: 'سياسة الخصوصية',
    titleEn: 'Privacy Policy',
    subtitleAr: 'حماية بيانات المستخدمين والمحادثات وسرية التواصل',
    subtitleEn: 'How we protect user data and privacy',
    keywords: 'سياسة الخصوصية البيانات حماية الخصوصية privacy policy',
  },
  {
    id: 'page-terms',
    kind: 'page',
    page: 'terms',
    titleAr: 'الشروط والأحكام',
    titleEn: 'Terms & Conditions',
    subtitleAr: 'اتفاقية استخدام منصة رِفاد والضوابط التنظيمية',
    subtitleEn: 'Terms of service and marketplace agreement',
    keywords: 'الشروط والاحكام الاتفاقية القوانين الحقوق terms conditions',
  },
  {
    id: 'page-contact',
    kind: 'page',
    page: 'contact',
    titleAr: 'تواصل معنا والدعم المباشر',
    titleEn: 'Contact Us & Direct Support',
    subtitleAr: 'أرسل استفسارك أو تواصل مع فريق رِفاد عبر الهاتف والواتساب',
    subtitleEn: 'Reach our support team via form, phone or WhatsApp',
    keywords: 'تواصل معنا اتصل بنا دعم فني رقم الهاتف واتساب البريد الالكتروني contact support whatsapp phone',
  },
];

function matchAllTokens(haystackRaw: string, tokens: string[]): boolean {
  if (tokens.length === 0) return false;
  const norm = normalizeArabicSearchText(haystackRaw);
  if (!norm) return false;
  return tokens.every((tok) => matchesNormalizedToken(norm, tok));
}

export function executeSiteSearch(input: {
  q: string;
  viewer: any | null;
  listings: any[];
  sellers: any[];
  categories: any[];
  breeds: any[];
  regions: any[];
  faqs: any[];
  isUserSuspended?: (userId: string) => boolean;
}): SiteSearchResult {
  const cleanQuery = typeof input.q === 'string' ? input.q.trim().slice(0, 120) : '';
  const normQuery = normalizeArabicSearchText(cleanQuery);
  const tokens = normQuery.split(' ').filter(Boolean);

  if (tokens.length === 0) {
    return {
      query: cleanQuery,
      total: 0,
      counts: { listings: 0, breeders: 0, catalog: 0, resources: 0 },
      listings: [],
      breeders: [],
      catalog: [],
      resources: [],
    };
  }

  const isSuspended = input.isUserSuspended || (() => false);
  const regionMap = new Map(input.regions.map((r) => [r.id, r]));
  const breedMap = new Map(input.breeds.map((b) => [b.id, b]));
  const categoryMap = new Map(input.categories.map((c) => [c.id, c]));
  const sellerMap = new Map(input.sellers.map((s) => [s.userId, s]));

  const searchCtx = {
    breeds: input.breeds,
    categories: input.categories,
    regions: input.regions,
    sellers: input.sellers,
  };

  // 1. Listings (strictly published & non-suspended sellers)
  const matchedListings = input.listings
    .filter((l) => l.status === 'Published' && !isSuspended(l.sellerId))
    .filter((l) => listingMatchesSearchQuery(l, cleanQuery, searchCtx));

  matchedListings.sort((a, b) => {
    const aTitle = normalizeArabicSearchText(a.title || '');
    const bTitle = normalizeArabicSearchText(b.title || '');
    const aExact = tokens.every((tok) => matchesNormalizedToken(aTitle, tok)) ? 1 : 0;
    const bExact = tokens.every((tok) => matchesNormalizedToken(bTitle, tok)) ? 1 : 0;
    if (aExact !== bExact) return bExact - aExact;
    const featDiff = (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
    if (featDiff !== 0) return featDiff;
    const aTime = Date.parse(a.publishedAt || a.createdAt || '') || 0;
    const bTime = Date.parse(b.publishedAt || b.createdAt || '') || 0;
    return bTime - aTime;
  });

  const listingResults: SiteSearchListingItem[] = matchedListings.slice(0, 6).map((l) => {
    const seller = sellerMap.get(l.sellerId);
    const region = regionMap.get(l.regionId);
    const breed = breedMap.get(l.breedId);
    const category = categoryMap.get(l.categoryId);
    const sortedImgs = Array.isArray(l.images)
      ? [...l.images].sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))
      : [];
    return {
      id: l.id,
      title: l.title,
      city: l.city || '',
      regionName: region?.name || '',
      breedName: breed?.name || '',
      categoryName: category?.name || '',
      priceAmount: Number(l.priceAmount || 0),
      quantity: Number(l.quantity || 1),
      isFeatured: Boolean(l.isFeatured),
      sellerName: seller?.displayName || '',
      sellerVerified: seller?.verificationStatus === 'Verified',
      imageUrl: sortedImgs[0]?.url || null,
    };
  });

  // 2. Breeders / Verified Sellers (active non-suspended only, public fields only)
  const matchedBreeders = input.sellers
    .filter((s) => !isSuspended(s.userId))
    .filter((s) => {
      const regName = regionMap.get(s.regionId)?.name || '';
      const haystack = [
        s.displayName,
        s.city,
        trCityName(s.city, 'en'),
        regName,
        trRegionName(regName, 'en'),
        s.specialty,
        trSellerSpecialty(s.specialty, 'en'),
        s.bio,
        s.verificationStatus === 'Verified' ? 'موثق مربي verified breeder' : 'مربي breeder',
      ]
        .filter(Boolean)
        .join(' ');
      return matchAllTokens(haystack, tokens);
    })
    .sort((a, b) => {
      const verDiff =
        (b.verificationStatus === 'Verified' ? 1 : 0) -
        (a.verificationStatus === 'Verified' ? 1 : 0);
      if (verDiff !== 0) return verDiff;
      return (Number(b.totalSales) || 0) - (Number(a.totalSales) || 0);
    });

  const breederResults: SiteSearchBreederItem[] = matchedBreeders.slice(0, 4).map((s) => ({
    userId: s.userId,
    displayName: s.displayName || '',
    city: s.city || '',
    regionName: regionMap.get(s.regionId)?.name || '',
    specialty: s.specialty || '',
    verified: s.verificationStatus === 'Verified',
    totalSales: Number(s.totalSales || 0),
    rating: Number(s.rating || 0),
  }));

  // 3. Catalog: Breeds, Categories & Occasions
  const catalogMatches: SiteSearchCatalogItem[] = [];

  for (const b of input.breeds) {
    const cat = categoryMap.get(b.categoryId);
    const haystack = [
      b.name,
      trBreedName(b.name, 'en'),
      b.origin,
      trBreedOrigin(b.origin, 'en'),
      b.description,
      cat?.name,
      cat?.name ? trCategoryName(cat.name, 'en') : '',
      'سلالة breed',
    ]
      .filter(Boolean)
      .join(' ');
    if (matchAllTokens(haystack, tokens)) {
      catalogMatches.push({
        id: `breed:${b.id}`,
        kind: 'breed',
        titleAr: b.name,
        titleEn: trBreedName(b.name, 'en'),
        subtitleAr: `${cat?.name || 'سلالة'} · ${b.origin || 'المملكة'}`,
        subtitleEn: `${trCategoryName(cat?.name, 'en')} · ${trBreedOrigin(b.origin, 'en') || 'KSA'}`,
        page: 'listings',
        listingFilters: { breedId: b.id },
      });
    }
  }

  for (const c of input.categories) {
    const parent = c.parentId ? categoryMap.get(c.parentId) : null;
    const kw = Array.isArray(c.keywords) ? c.keywords.join(' ') : '';
    const haystack = [
      c.name,
      trCategoryName(c.name, 'en'),
      c.description,
      trCategoryDesc(c.description, 'en'),
      kw,
      parent?.name,
      'قسم تصنيف category',
    ]
      .filter(Boolean)
      .join(' ');
    if (matchAllTokens(haystack, tokens)) {
      catalogMatches.push({
        id: `cat:${c.id}`,
        kind: 'category',
        titleAr: c.name,
        titleEn: trCategoryName(c.name, 'en'),
        subtitleAr: parent ? `قسم فرعي ضمن ${parent.name}` : c.description || 'تصنيف رئيسي',
        subtitleEn: parent
          ? `Subcategory under ${trCategoryName(parent.name, 'en')}`
          : trCategoryDesc(c.description, 'en') || 'Main category',
        page: 'listings',
        listingFilters: c.parentId
          ? { categoryId: c.parentId, subCategoryId: c.id }
          : { categoryId: c.id },
      });
    }
  }

  for (const occ of OCCASION_DEFINITIONS) {
    const haystack = [
      occ.navLabelAr,
      occ.navLabelEn,
      occ.navDescAr,
      occ.navDescEn,
      occ.titleAr,
      occ.titleAccentAr,
      occ.titleEn,
      occ.subtitleAr,
      occ.subtitleEn,
      'مناسبات موسم occasion',
    ]
      .filter(Boolean)
      .join(' ');
    if (matchAllTokens(haystack, tokens)) {
      catalogMatches.push({
        id: `occ:${occ.slug}`,
        kind: 'occasion',
        titleAr: occ.navLabelAr,
        titleEn: occ.navLabelEn,
        subtitleAr: occ.navDescAr,
        subtitleEn: occ.navDescEn,
        page: 'occasions',
        occasionSlug: occ.slug,
      });
    }
  }

  // 4. Resources: Tools, Pages & FAQs
  const resourceMatches: SiteSearchResourceItem[] = [];

  for (const entry of STATIC_SITE_ENTRIES) {
    const haystack = [
      entry.titleAr,
      entry.titleEn,
      entry.subtitleAr,
      entry.subtitleEn,
      entry.keywords,
    ].join(' ');
    if (matchAllTokens(haystack, tokens)) {
      resourceMatches.push({
        id: entry.id,
        kind: entry.kind,
        titleAr: entry.titleAr,
        titleEn: entry.titleEn,
        subtitleAr: entry.subtitleAr,
        subtitleEn: entry.subtitleEn,
        page: entry.page,
      });
    }
  }

  for (const faq of input.faqs) {
    const haystack = [faq.question, faq.answer, 'سؤال شائع مساعدة faq'].join(' ');
    if (matchAllTokens(haystack, tokens)) {
      resourceMatches.push({
        id: `faq:${faq.id}`,
        kind: 'faq',
        titleAr: faq.question,
        titleEn: faq.question,
        subtitleAr: 'الأسئلة الشائعة ومركز المساعدة',
        subtitleEn: 'Help Center & FAQ',
        page: 'help',
      });
    }
  }

  const catalogSlice = catalogMatches.slice(0, 6);
  const resourceSlice = resourceMatches.slice(0, 6);

  return {
    query: cleanQuery,
    total:
      matchedListings.length +
      matchedBreeders.length +
      catalogMatches.length +
      resourceMatches.length,
    counts: {
      listings: matchedListings.length,
      breeders: matchedBreeders.length,
      catalog: catalogMatches.length,
      resources: resourceMatches.length,
    },
    listings: listingResults,
    breeders: breederResults,
    catalog: catalogSlice,
    resources: resourceSlice,
  };
}
