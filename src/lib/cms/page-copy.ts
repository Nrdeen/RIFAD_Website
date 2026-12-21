/**
 * Secondary marketing copy on the services, how-it-works and pricing pages.
 * Built-in values reproduce the approved text exactly; owner overrides are stored in `pages.copy`
 * (override-only: an empty language keeps the built-in text).
 */
import type { Bilingual } from './types';

export interface PageCopyEntry {
  key: string;
  label: Bilingual;
  builtin: Bilingual;
  multiline?: boolean;
}

export interface PageCopyGroup {
  id: 'services' | 'how' | 'pricing';
  label: Bilingual;
  entries: PageCopyEntry[];
}

const e = (key: string, labelAr: string, labelEn: string, ar: string, en = '', multiline = false): PageCopyEntry => ({
  key,
  label: { ar: labelAr, en: labelEn },
  builtin: { ar, en },
  multiline,
});

export const PAGE_COPY_GROUPS: PageCopyGroup[] = [
  {
    id: 'services',
    label: { ar: 'صفحة الخدمات', en: 'Services page' },
    entries: [
      e('services.catalog.title', 'عنوان قائمة الخدمات', 'Catalog title', 'قائمة خدمات وأدوات المنصة'),
      e('services.catalog.subtitle', 'وصف قائمة الخدمات', 'Catalog subtitle', 'صفّ الخدمات حسب دورك للوصول السريع للأداة المطلوبة'),
      e('services.journey.title', 'عنوان الخطوات', 'Journey title', 'كيف نخدمك خطوة بخطوة؟'),
      e('services.journey.subtitle', 'وصف الخطوات', 'Journey subtitle', 'مسار واضح من البحث والمقارنة حتى الاستلام الآمن'),
      e('services.journey.link', 'رابط الدليل الكامل', 'Full guide link', 'اقرأ الدليل الكامل لكيفية عمل السوق'),
      e('services.journey.step1.title', 'الخطوة 1 — العنوان', 'Step 1 — title', 'ابحث وقارن'),
      e('services.journey.step1.body', 'الخطوة 1 — النص', 'Step 1 — text', 'حدّد السلالة والمنطقة والغرض وقارن بين الإعلانات والمواصفات ومؤشر الأسعار.', '', true),
      e('services.journey.step2.title', 'الخطوة 2 — العنوان', 'Step 2 — title', 'عاين وتأكد'),
      e('services.journey.step2.body', 'الخطوة 2 — النص', 'Step 2 — text', 'راجع الصور والفيديو، اطّلع على حالة التحصين، وتواصل مباشرة مع المربي للاستفسار.', '', true),
      e('services.journey.step3.title', 'الخطوة 3 — العنوان', 'Step 3 — title', 'اتفق وأتمّ'),
      e('services.journey.step3.body', 'الخطوة 3 — النص', 'Step 3 — text', 'قدّم عرض السعر أو اطلب خدمة النقل والفحص البيطري المرافقة لإتمام صفقتك باطمئنان.', '', true),
      e('services.highlight1.title', 'الميزة 1 — العنوان', 'Highlight 1 — title', 'بيانات موثّقة'),
      e('services.highlight1.desc', 'الميزة 1 — النص', 'Highlight 1 — text', 'مراجعة إدارية للبيانات والشهادات قبل الاعتماد.'),
      e('services.highlight2.title', 'الميزة 2 — العنوان', 'Highlight 2 — title', 'تواصل مباشر'),
      e('services.highlight2.desc', 'الميزة 2 — النص', 'Highlight 2 — text', 'تواصل مباشر وفوري بدون عمولات وساطة خفية.'),
      e('services.highlight3.title', 'الميزة 3 — العنوان', 'Highlight 3 — title', 'كل مناطق المملكة'),
      e('services.highlight3.desc', 'الميزة 3 — النص', 'Highlight 3 — text', 'تغطية لـ 13 منطقة سعودية ومزودي خدمات محليين.'),
      e('services.highlight4.title', 'الميزة 4 — العنوان', 'Highlight 4 — title', 'دعم واستفسارات'),
      e('services.highlight4.desc', 'الميزة 4 — النص', 'Highlight 4 — text', 'فريق مساندة لمتابعة طلبات الخدمات والاستفسارات.'),
      e('services.request.title', 'عنوان نموذج طلب الخدمة', 'Request form title', 'طلب خدمة مساندة (نقل / أعلاف / بيطرة / تجهيز ولائم)'),
      e('services.request.subtitle', 'وصف نموذج طلب الخدمة', 'Request form subtitle', 'أرسل تفاصيل احتياجك ليتم ربطك بأقرب مزود خدمة معتمد في منطقتك.'),
      e('services.request.success', 'رسالة نجاح الطلب', 'Request success title', 'تم استلام طلب الخدمة بنجاح'),
    ],
  },
  {
    id: 'how',
    label: { ar: 'صفحة كيف يعمل السوق', en: 'How-it-works page' },
    entries: [
      e('how.dock.label', 'عنوان شريط الممارسات', 'Trust strip label', 'ممارسات آمنة:', 'Safe buying practices:'),
      e('how.dock.item1', 'الممارسة 1', 'Practice 1', '✓ راجع المواصفات والصور قبل الاتفاق', '✓ Review specs and photos before you agree'),
      e('how.dock.item2', 'الممارسة 2', 'Practice 2', '✓ احتفظ بالتواصل داخل المنصة عند الإمكان', '✓ Keep conversations on-platform when possible'),
      e('how.dock.item3', 'الممارسة 3', 'Practice 3', '✓ أبلغ عن الإعلانات المشبوهة للمراجعة', '✓ Report suspicious listings for review'),
      e('how.dock.cta', 'زر الدعم في الشريط', 'Strip support button', 'تواصل مع الدعم', 'Contact support'),
      e('how.pillars.title', 'عنوان ركائز الموثوقية', 'Trust pillars title', 'ركائز الموثوقية في السوق'),
      e('how.pillar1.title', 'الركيزة 1 — العنوان', 'Pillar 1 — title', 'ملفات مربين وتوثيق', 'Breeder profiles & verification'),
      e('how.pillar1.desc', 'الركيزة 1 — النص', 'Pillar 1 — text', 'ملفات مراح واضحة مع طلب توثيق اختياري بعد مراجعة الإدارة.', 'Clear ranch profiles with optional verification after admin review.'),
      e('how.pillar2.title', 'الركيزة 2 — العنوان', 'Pillar 2 — title', 'مواصفات وتحصين واضح'),
      e('how.pillar2.desc', 'الركيزة 2 — النص', 'Pillar 2 — text', 'حقول إلزامية للعمر والوزن والكمية والتحصين قبل نشر الإعلان.'),
      e('how.pillar3.title', 'الركيزة 3 — العنوان', 'Pillar 3 — title', 'تواصل داخل المنصة'),
      e('how.pillar3.desc', 'الركيزة 3 — النص', 'Pillar 3 — text', 'محادثات موثقة ورسائل مباشرة بين المشتري والبائع.'),
      e('how.pillar4.title', 'الركيزة 4 — العنوان', 'Pillar 4 — title', 'دعم ومراجعة مستمرة'),
      e('how.pillar4.desc', 'الركيزة 4 — النص', 'Pillar 4 — text', 'مراجعة للبلاغات والإعلانات لضمان سلامة البيئة التجارية.'),
      e('how.safety.title', 'عنوان قواعد الشراء', 'Safe buying title', 'قواعد الشراء الآمن', 'Safe buying tips'),
      e('how.safety.question', 'سؤال الاستفسار الإضافي', 'Extra question prompt', 'هل لديك استفسار إضافي؟', 'Have another question?'),
      e('how.safety.cta', 'زر التواصل', 'Contact button', 'تواصل معنا', 'Contact us'),
    ],
  },
  {
    id: 'pricing',
    label: { ar: 'صفحة الباقات', en: 'Pricing page' },
    entries: [
      e('pricing.boost.eyebrow', 'عنوان تمهيدي للتمييز', 'Boost eyebrow', 'تمييز الإعلانات', 'LISTING BOOST'),
      e('pricing.boost.title', 'عنوان قسم التمييز', 'Boost title', 'اجعل إعلانك أكثر ظهوراً وانتشاراً', 'Make your listing more visible'),
      e(
        'pricing.boost.description',
        'وصف قسم التمييز',
        'Boost description',
        'تظهر الإعلانات المميزة في القسم البارز بصفحة الإعلانات طوال مدة التمييز. كما تحصل باقتا برو وماكس على رصيد شهري مجاني للتمييز لمدة 3 أيام.',
        'Boosted active listings are pinned in the featured showcase on the Listings page. Pro and Max plans also include monthly free 3-day boost credits.',
        true
      ),
      e('pricing.boost.cta', 'زر طلب التمييز', 'Boost button', 'اطلب التمييز الآن', 'Order Boost'),
      e(
        'pricing.boost.footnote',
        'ملاحظة رصيد التمييز',
        'Boost footnote',
        'رصيد التمييز لا تنتهي صلاحيته، ويمكنك تطبيقه على أي إعلان نشط من لوحة حسابك.',
        'Purchased boost credits never expire and can be applied to any active listing from your dashboard.',
        true
      ),
      e('pricing.features.eyebrow', 'عنوان تمهيدي للمزايا', 'Features eyebrow', 'مع رِفاد...', 'WITH RIFAD...'),
      e('pricing.features.title', 'عنوان قسم المزايا', 'Features title', 'كل احتياجاتك في مكان واحد', 'All Your Needs In One Place'),
      e(
        'pricing.features.description',
        'وصف قسم المزايا',
        'Features description',
        'لسنا مجرد سوق إلكتروني فحسب، بل نوفر لك جميع الأدوات الحديثة لتنمية مبيعات مراحك رقمياً (رفع الفيديو، التنبيهات الذكية، قوالب النشر) في منصة واحدة.',
        'Not just a marketplace — we give you every modern tool needed to grow your farm and livestock sales digitally (video uploads, smart alerts, reusable templates) in one platform.',
        true
      ),
      e('pricing.feature1.title', 'الميزة 1 — العنوان', 'Feature 1 — title', 'إدارة متقدمة للوسائط', 'Advanced Media Management'),
      e(
        'pricing.feature1.desc',
        'الميزة 1 — النص',
        'Feature 1 — text',
        'أضف صوراً واضحة وفيديوهات توضيحية لإعلاناتك مع إبراز تفاصيل القطيع وحماية المحتوى.',
        'Attach high-resolution photos and videos to your listings with automatic visual clarity and protection.',
        true
      ),
      e('pricing.feature2.title', 'الميزة 2 — العنوان', 'Feature 2 — title', 'نظام تنبيهات ذكي', 'Smart Alert System'),
      e(
        'pricing.feature2.desc',
        'الميزة 2 — النص',
        'Feature 2 — text',
        'استلم إشعارات فورية عند نشر إعلانات جديدة مطابقة للمنطقة والسلالة التي تبحث عنها.',
        'Receive instant notifications whenever new livestock matching your preferred region and breed is listed.',
        true
      ),
      e('pricing.feature3.title', 'الميزة 3 — العنوان', 'Feature 3 — title', 'تصفية وبحث دقيق', 'Precision Search & Filtering'),
      e(
        'pricing.feature3.desc',
        'الميزة 3 — النص',
        'Feature 3 — text',
        'يمكّن المشترين من الوصول إلى إعلاناتك بدقة حسب السلالة، العمر، الوزن، والمنطقة.',
        'Help buyers find your livestock accurately by breed, age, weight, region, and verification status.',
        true
      ),
      e('pricing.feature4.title', 'الميزة 4 — العنوان', 'Feature 4 — title', 'مسودات وقوالب الإعلانات', 'Listing Drafts & Templates'),
      e(
        'pricing.feature4.desc',
        'الميزة 4 — النص',
        'Feature 4 — text',
        'أنشئ مسودات جاهزة للسلالات التي تبيعها باستمرار لتتمكن من نشر إعلاناتك القادمة خلال ثوانٍ.',
        'Save reusable templates for the livestock breeds you trade regularly and publish future listings in seconds.',
        true
      ),
    ],
  },
];

const ENTRY_BY_KEY = new Map(PAGE_COPY_GROUPS.flatMap((g) => g.entries.map((entry) => [entry.key, entry] as const)));

export function isPageCopyKey(key: string): boolean {
  return ENTRY_BY_KEY.has(key);
}

export function pageCopyBuiltin(key: string): Bilingual {
  return ENTRY_BY_KEY.get(key)?.builtin ?? { ar: '', en: '' };
}
