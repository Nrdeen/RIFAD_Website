import {
  PLATFORM_SHOWCASE_LISTING_ID,
  SHOWCASE_SLOTS,
  type Bilingual,
  type ShowcaseItem,
  type ShowcaseKind,
  type ShowcaseSlot,
  type ShowcasesDoc,
} from './types';

const bi = (ar: string, en = ''): Bilingual => ({ ar, en });

export const SHOWCASE_DISCLOSURE = bi(
  'نموذج توضيحي — ليس صفقة مكتملة',
  'Illustrative sample — not a completed sale'
);

const PROFILE_DISCLOSURE = bi('نموذج توضيحي لملف مراح', 'Illustrative ranch profile sample');

function emptyItem(id: string, slot: ShowcaseSlot, kind: ShowcaseKind): ShowcaseItem {
  return {
    id,
    slot,
    kind,
    visible: false,
    archived: false,
    disclosure: SHOWCASE_DISCLOSURE,
    title: bi('', ''),
    summary: bi('', ''),
    body: bi('', ''),
    breedLabel: bi('', ''),
    city: bi('', ''),
    headCount: bi('', ''),
    saleMode: bi('', ''),
    inspectionNote: bi('', ''),
    illustrativePriceSar: null,
    image: 'asset:cat-sheep',
    listingId: '',
    sellerUserId: '',
    storyAttribution: bi('', ''),
    storyRole: bi('', ''),
    specs: { ar: [], en: [] },
  };
}

export function defaultShowcases(): ShowcasesDoc {
  const profile: ShowcaseItem = {
    ...emptyItem('showcase_breeders_profile', 'breeders.illustrativeProfile', 'livestock'),
    visible: true,
    disclosure: PROFILE_DISCLOSURE,
    title: bi('مراح الوبر للنعيمي', 'Al-Wabar Naimi Ranch'),
    summary: bi(
      'مراح متخصص في تربية النعيمي وتجهيز ذبائح المناسبات مع عرض واضح للمواصفات قبل المعاينة.',
      'Ranch focused on Naimi sheep and seasonal slaughter supply, with clear specs before field inspection.'
    ),
    body: bi(
      'هذا نموذج يوضّح شكل بطاقة المربي في الدليل — ليس حساباً ببيعات أو تقييمات مُسجَّلة على المنصة.',
      'This card shows how a breeder profile appears in the directory — not a profile with recorded sales or ratings.'
    ),
    breedLabel: bi('أغنام نعيمي وتجهيز ذبائح', 'Naimi sheep & seasonal supply'),
    city: bi('القصيم — بريدة', 'Al-Qassim — Buraidah'),
    headCount: bi('', ''),
    image: 'asset:cat-breeding',
    specs: {
      ar: ['معاينة ميدانية قبل الاتفاق', 'إعلانات حقيقية تُنشر عبر المنصة عند الجاهزية'],
      en: ['Field inspection before agreement', 'Real listings are published on the platform when ready'],
    },
  };

  const deal: ShowcaseItem = {
    ...emptyItem('showcase_breeders_deal_livestock', 'breeders.illustrativeDeal', 'livestock'),
    visible: true,
    title: bi('خروف نعيمي للذبح — سعر استرشادي للمعاينة', 'Naimi slaughter lamb — indicative inspection price'),
    summary: bi(
      'مثال على بطاقة صفقة توضيحية مع سعر استرشادي وملاحظة معاينة — دون تسجيل بيعة مكتملة.',
      'Sample deal card with an indicative price and inspection note — not a recorded completed sale.'
    ),
    body: bi(
      'يمكن ربط هذا النموذج بإعلان توضيحي على السوق لعرض التفاصيل الكاملة.',
      'This sample may link to the illustrative marketplace listing for full detail.'
    ),
    breedLabel: bi('أغنام نعيمي', 'Naimi sheep'),
    city: bi('الرياض', 'Riyadh'),
    headCount: bi('رأس واحد', '1 head'),
    saleMode: bi('سعر استرشادي', 'Indicative price'),
    inspectionNote: bi('معاينة ميدانية قبل الاتفاق', 'Field inspection before agreement'),
    illustrativePriceSar: 1500,
    image: 'asset:cat-sheep',
    listingId: PLATFORM_SHOWCASE_LISTING_ID,
    sellerUserId: '',
    specs: {
      ar: ['نموذج توضيحي', 'سعر استرشادي فقط', 'لا يؤثر على إحصاءات المنصة'],
      en: ['Illustrative sample', 'Indicative price only', 'Does not affect platform stats'],
    },
  };

  const story: ShowcaseItem = {
    ...emptyItem('showcase_breeders_story', 'breeders.illustrativeStory', 'general'),
    visible: true,
    disclosure: bi('اقتباس توضيحي', 'Illustrative quote'),
    title: bi('تنسيق المعاينة قبل الاتفاق', 'Scheduling inspection before agreement'),
    summary: bi('اقتباس يوضّح فائدة عرض المواصفات بوضوح.', 'Quote on presenting specs clearly before visits.'),
    body: bi(
      '«أرفع صور الحلال ومواصفاته على رِفاد فيصل المشتري لحجز موعد معاينة دون ادعاء بيعات سابقة.»',
      '“I list photos and specs on RIFAD so buyers can book an inspection — without claiming past sales.”'
    ),
    storyAttribution: bi('مربي نعيمي — القصيم (نموذج)', 'Naimi breeder — Al-Qassim (sample)'),
    storyRole: bi('مراح صغير — بريدة', 'Small ranch — Buraidah'),
  };

  const listing: ShowcaseItem = {
    ...emptyItem('showcase_marketplace_listing', 'marketplace.illustrativeListing', 'livestock'),
    visible: true,
    listingId: PLATFORM_SHOWCASE_LISTING_ID,
    sellerUserId: '',
    title: bi('إعلان حلال توضيحي على السوق', 'Illustrative livestock listing'),
    summary: bi('مرتبط بالإعلان التوضيحي الوحيد على المنصة.', 'Linked to the single illustrative listing on the platform.'),
    illustrativePriceSar: 1500,
    image: 'asset:cat-sheep',
  };

  const camel: ShowcaseItem = {
    ...emptyItem('showcase_camel_sample', 'camel.illustrativeSample', 'camels'),
    visible: true,
    disclosure: bi('نموذج توضيحي — إبل', 'Illustrative camel sample'),
    title: bi('منقية سواكني — عرض تخطيطي', 'Sawakni herd — layout sample'),
    summary: bi(
      'مثال على عرض فرديات الإبل مع سعر استرشادي للمعاينة فقط.',
      'Sample camel listing layout with indicative inspection price only.'
    ),
    breedLabel: bi('إبل سواكني', 'Sawakni camels'),
    city: bi('الشرقية — الأحساء', 'Eastern Province — Al-Ahsa'),
    headCount: bi('قعدان مختارة', 'Selected young camels'),
    illustrativePriceSar: 28000,
    image: 'asset:cat-camels',
    inspectionNote: bi('شوف وحوف في المراح', 'Field inspection at the ranch'),
  };

  const livestock: ShowcaseItem = {
    ...emptyItem('showcase_livestock_sample', 'livestock.illustrativeSample', 'livestock'),
    visible: true,
    disclosure: bi('نموذج توضيحي — حلال', 'Illustrative livestock sample'),
    title: bi('قطيع حري — عرض تخطيطي', 'Harri herd — layout sample'),
    summary: bi(
      'مثال على عرض قطيع أغنام مع تفاصيل المعاينة والنقل.',
      'Sample herd listing with inspection and transport notes.'
    ),
    breedLabel: bi('أغنام حري', 'Harri sheep'),
    city: bi('مكة — الطائف', 'Makkah — Taif'),
    headCount: bi('عدد حسب الاتفاق', 'Head count per agreement'),
    illustrativePriceSar: 12000,
    image: 'asset:cat-breeding',
    inspectionNote: bi('معاينة في المراح', 'Ranch inspection'),
  };

  return { items: [profile, deal, story, listing, camel, livestock] };
}

export function activeShowcaseItems(doc: ShowcasesDoc | undefined | null): ShowcaseItem[] {
  if (!doc?.items?.length) return [];
  return doc.items.filter((i) => i.visible && !i.archived);
}

export function showcaseForSlot(doc: ShowcasesDoc | undefined | null, slot: ShowcaseSlot): ShowcaseItem | null {
  const match = activeShowcaseItems(doc).find((i) => i.slot === slot);
  return match ?? null;
}

export function showcasesBySlotPrefix(doc: ShowcasesDoc | undefined | null, prefix: string): ShowcaseItem[] {
  return activeShowcaseItems(doc).filter((i) => i.slot === prefix || i.slot.startsWith(`${prefix}.`));
}

export function assertShowcaseSlot(value: unknown): ShowcaseSlot {
  if (typeof value === 'string' && (SHOWCASE_SLOTS as readonly string[]).includes(value)) {
    return value as ShowcaseSlot;
  }
  return 'breeders.illustrativeDeal';
}

export function assertShowcaseKind(value: unknown, fallback: ShowcaseKind = 'general'): ShowcaseKind {
  if (value === 'camels' || value === 'livestock' || value === 'general') return value;
  return fallback;
}