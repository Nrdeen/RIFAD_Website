import { blocksToPlainText } from './richtext';
import type {
  Bilingual,
  BilingualBlocks,
  HelpArticle,
  HelpCategory,
  HelpCenterDoc,
  HelpFaqItem,
  HelpPublishStatus,
  LinkTarget,
  PageIconKey,
  RichBlock,
} from './types';

const bi = (ar: string, en = ''): Bilingual => ({ ar, en });

/** Default articles appended only when a category has zero published articles and the id is not already present. */
export const HELP_ESSENTIAL_ARTICLE_IDS = new Set(['hc_art_account_security', 'hc_art_sign-in-and-password']);

export function supplementEmptyHelpCategoryArticles(
  articles: HelpArticle[],
  defaultArticles: HelpArticle[],
  categories: HelpCategory[]
): HelpArticle[] {
  const existingIds = new Set(articles.map((a) => a.id));
  const out = [...articles];
  for (const cat of categories) {
    if (!cat.visible) continue;
    if (out.some((a) => a.categoryId === cat.id)) continue;
    for (const candidate of defaultArticles) {
      if (candidate.categoryId !== cat.id) continue;
      if (!HELP_ESSENTIAL_ARTICLE_IDS.has(candidate.id)) continue;
      if (existingIds.has(candidate.id)) continue;
      out.push(candidate);
      existingIds.add(candidate.id);
    }
  }
  return out;
}

function paragraphBlock(text: string): RichBlock {
  return { type: 'paragraph', text: [{ t: text }] };
}

function blocks(ar: string[], en: string[] = []): BilingualBlocks {
  const enLines = en.length ? en : ar;
  return {
    ar: ar.map(paragraphBlock),
    en: enLines.map(paragraphBlock),
  };
}

function article(
  partial: Omit<HelpArticle, 'sections' | 'steps' | 'relatedArticleIds' | 'videoUrl' | 'featureCta' | 'scheduledAt' | 'updatedAt'> & {
    sections?: HelpArticle['sections'];
    steps?: HelpArticle['steps'];
    relatedArticleIds?: string[];
    videoUrl?: string;
    featureCta?: HelpArticle['featureCta'];
    updatedAt?: string;
  }
): HelpArticle {
  return {
    scheduledAt: null,
    sections: [],
    steps: [],
    videoUrl: '',
    relatedArticleIds: [],
    featureCta: null,
    updatedAt: partial.updatedAt ?? '2026-12-21T00:00:00.000Z',
    ...partial,
  };
}

function cat(
  id: string,
  slug: string,
  icon: PageIconKey,
  order: number,
  titleAr: string,
  titleEn: string,
  descAr: string,
  descEn: string
): HelpCategory {
  return {
    id,
    slug,
    icon,
    order,
    visible: true,
    title: bi(titleAr, titleEn),
    description: bi(descAr, descEn),
  };
}

const cta = (labelAr: string, labelEn: string, target: LinkTarget) => ({
  label: bi(labelAr, labelEn),
  target,
});

export function defaultHelpCenter(): HelpCenterDoc {
  const categories: HelpCategory[] = [
    cat('hc_cat_start', 'getting-started', 'info', 1, 'البدء السريع', 'Getting Started', 'تعرف على رِفاد وكيف تتنقل في السوق.', 'Learn RIFAD and how to navigate the marketplace.'),
    cat('hc_cat_account', 'account-security', 'lock', 2, 'الحساب والأمان', 'Account & Security', 'تسجيل الدخول والتوثيق وإدارة بياناتك.', 'Sign-in, verification, and account settings.'),
    cat('hc_cat_listings', 'listings', 'file', 3, 'الإعلانات', 'Listings', 'إنشاء الإعلانات وتعديلها وقواعد النشر.', 'Creating, editing, and publishing listings.'),
    cat('hc_cat_trade', 'buying-selling', 'search', 4, 'الشراء والبيع', 'Buying & Selling', 'البحث والتواصل والاتفاق خارج المنصة.', 'Search, contact sellers, and complete deals safely.'),
    cat('hc_cat_breeders', 'breeders', 'heart', 5, 'المربون', 'Breeders', 'دليل المربين وتوثيق المراح.', 'Breeder directory and ranch verification.'),
    cat('hc_cat_commission', 'commission-fees', 'dashboard', 6, 'العمولة والرسوم', 'Commission & Fees', 'عمولة البيع بعد الصفقة ورسوم الإبراز.', 'Post-sale commission and featured listing fees.'),
    cat('hc_cat_subs', 'subscriptions', 'check', 7, 'الباقات والاشتراكات', 'Subscriptions', 'باقات الإبراز والتاجر والمربي.', 'Featured and seller subscription plans.'),
    cat('hc_cat_messages', 'messages', 'dashboard', 8, 'الرسائل', 'Messages', 'المحادثات والإشعارات داخل الحساب.', 'Inbox messages and account notifications.'),
    cat('hc_cat_safety', 'safety', 'shield', 9, 'الأمان والإبلاغ', 'Safety & Reporting', 'تجنب الاحتيال والإبلاغ عن المخالفات.', 'Avoid fraud and report suspicious listings.'),
    cat('hc_cat_tools', 'rifad-tools', 'search', 10, 'أدوات رِفاد', 'RIFAD Tools', 'حاسبات الأوزان والنقل والولائم والأعلاف.', 'Weight, transport, feast, and feed calculators.'),
    cat('hc_cat_tech', 'technical-support', 'info', 11, 'الدعم الفني', 'Technical Support', 'متصفحك والتخزين المؤقت وطرق التواصل.', 'Browser tips, cache, and how to reach support.'),
  ];

  const articles: HelpArticle[] = [
    article({
      id: 'hc_art_welcome',
      slug: 'welcome-to-rifad',
      categoryId: 'hc_cat_start',
      status: 'published',
      title: bi('مرحباً بك في رِفاد', 'Welcome to RIFAD'),
      description: bi(
        'سوق سعودي للماشية والسلالات: تصفح الإعلانات، تواصل مع المربين، وانشر عروضك بشفافية.',
        'A Saudi livestock marketplace: browse listings, contact breeders, and publish offers with clarity.'
      ),
      sections: [
        {
          id: 's1',
          heading: bi('ماذا يقدم السوق؟', 'What does the marketplace offer?'),
          paragraphs: blocks(
            [
              'دليل إعلانات منشورة مع فلاتر للسلالة والمنطقة والسعر.',
              'ملفات مربين مع طلب توثيق اختياري يزيد الثقة.',
              'أدوات مساعدة (أوزان، نقل، ولائم، أعلاف) دون دفع داخل التطبيق.',
            ],
            [
              'A published listings directory with breed, region, and price filters.',
              'Breeder profiles with optional verification for trust.',
              'Helper calculators (weights, transport, feast, feed)—no in-app payment checkout.',
            ]
          ),
        },
      ],
      featureCta: cta('تصفح الإعلانات', 'Browse listings', '/listings'),
      relatedArticleIds: ['hc_art_create-account', 'hc_art_how-buy'],
    }),
    article({
      id: 'hc_art_create-account',
      slug: 'create-your-account',
      categoryId: 'hc_cat_start',
      status: 'published',
      title: bi('إنشاء حساب والدخول', 'Create an account & sign in'),
      description: bi('التسجيل برقم الجوال أو البريد حسب إعدادات المنصة، ثم فتح لوحة التحكم.', 'Register with phone or email per platform settings, then open your dashboard.'),
      steps: [
        { id: 'st1', title: bi('افتح صفحة الدخول', 'Open sign-in'), body: bi('من «حسابي» أو زر تسجيل الدخول في الترويسة.', 'Use My Account or the header sign-in button.') },
        { id: 'st2', title: bi('أكمل البيانات المطلوبة', 'Complete required fields'), body: bi('أدخل رقم الجوال أو البريد وكلمة المرور وفق سياسة المنصة.', 'Enter phone or email and password per the platform policy.') },
        { id: 'st3', title: bi('انتقل للوحة التحكم', 'Go to dashboard'), body: bi('بعد التفعيل يمكنك إضافة إعلان وإدارة الرسائل والعمولة.', 'Once active you can add listings, messages, and commission records.') },
      ],
      featureCta: cta('حسابي', 'My account', '/dashboard'),
      relatedArticleIds: ['hc_art_verify-breeder', 'hc_art_publish-listing'],
    }),
    article({
      id: 'hc_art_account_security',
      slug: 'account-security-overview',
      categoryId: 'hc_cat_account',
      status: 'published',
      title: bi('نظرة على الحساب والأمان', 'Account & security overview'),
      description: bi(
        'إدارة بيانات الدخول، التحقق من الجوال، وتقليل مخاطر الوصول غير المصرح به.',
        'Manage sign-in details, phone verification, and reduce unauthorized access risk.'
      ),
      steps: [
        {
          id: 'st1',
          title: bi('بيانات الدخول', 'Sign-in details'),
          body: bi('استخدم كلمة مرور قوية ولا تشارك رمز التحقق مع أي طرف.', 'Use a strong password and never share one-time codes.'),
        },
        {
          id: 'st2',
          title: bi('التحقق من الجوال', 'Phone verification'),
          body: bi('أكمل التحقق عندما يطلبه النظام لفتح ميزات الحساب.', 'Complete verification when the platform prompts you to unlock account features.'),
        },
        {
          id: 'st3',
          title: bi('الجلسات والخروج', 'Sessions & sign-out'),
          body: bi('سجّل الخروج من الأجهزة المشتركة وحدّث كلمة المرور إذا لاحظت نشاطاً غريباً.', 'Sign out on shared devices and update your password if you notice unusual activity.'),
        },
      ],
      featureCta: cta('لوحة التحكم', 'Dashboard', '/dashboard'),
      relatedArticleIds: ['hc_art_create-account', 'hc_art_safety-report'],
    }),
    article({
      id: 'hc_art_sign-in-and-password',
      slug: 'sign-in-and-password',
      categoryId: 'hc_cat_account',
      status: 'published',
      title: bi('تسجيل الدخول وكلمة المرور', 'Sign-in & password'),
      description: bi(
        'سياسة كلمة المرور الحالية وخطوات استعادة الوصول عبر الدعم عند الحاجة.',
        'Current password policy and how to regain access through support when needed.'
      ),
      sections: [
        {
          id: 's1',
          heading: bi('سياسة كلمة المرور', 'Password policy'),
          paragraphs: blocks(
            ['المنصة تطبّق حداً أدنى لطول وتعقيد كلمة المرور عند التسجيل أو التغيير.'],
            ['The platform enforces minimum length and complexity when you register or change your password.']
          ),
        },
      ],
      featureCta: cta('الدخول', 'Sign in', '/dashboard'),
      relatedArticleIds: ['hc_art_create-account'],
    }),
    article({
      id: 'hc_art_publish-listing',
      slug: 'publish-a-listing',
      categoryId: 'hc_cat_listings',
      status: 'published',
      title: bi('نشر إعلان جديد', 'Publish a new listing'),
      description: bi('إضافة صور ومواصفات واضحة قبل الإرسال للمراجعة أو النشر المباشر حسب دورك.', 'Add clear photos and specs before moderation or direct publish per your role.'),
      steps: [
        { id: 'st1', title: bi('افتح «أضف إعلان»', 'Open Add listing'), body: bi('حدد الفئة والسلالة والمنطقة والمدينة.', 'Pick category, breed, region, and city.') },
        { id: 'st2', title: bi('الصور والوصف', 'Photos & description'), body: bi('ارفع صوراً حقيقية واذكر العمر والوزن والتحصين والكمية.', 'Upload real photos; state age, weight, vaccination, and quantity.') },
        { id: 'st3', title: bi('السعر والنشر', 'Price & publish'), body: bi('حدد السعر أو قابلية التفاوض ثم احفظ أو انشر.', 'Set price or negotiable flag, then save or publish.') },
      ],
      featureCta: cta('أضف إعلاناً', 'Add a listing', '/add'),
      relatedArticleIds: ['hc_art_listing-rules', 'hc_art_edit-listing'],
    }),
    article({
      id: 'hc_art_edit-listing',
      slug: 'edit-or-pause-listing',
      categoryId: 'hc_cat_listings',
      status: 'published',
      title: bi('تعديل أو إيقاف إعلان', 'Edit or pause a listing'),
      description: bi('من لوحة التحكم › إعلاناتي يمكنك التحديث أو تعليق العرض.', 'From Dashboard › My listings you can update or pause an offer.'),
      sections: [
        {
          id: 's1',
          heading: bi('متى أحدّث الإعلان؟', 'When to update?'),
          paragraphs: blocks(
            ['بعد البيع الجزئي، تغيير السعر، أو تصحيح مواصفات المعاينة.'],
            ['After partial sale, price change, or correcting inspection specs.']
          ),
        },
      ],
      featureCta: cta('إعلاناتي', 'My listings', '/dashboard'),
    }),
    article({
      id: 'hc_art_listing-rules',
      slug: 'listing-rules-moderation',
      categoryId: 'hc_cat_listings',
      status: 'published',
      title: bi('قواعد النشر والمراجعة', 'Listing rules & moderation'),
      description: bi('محتوى صادق، بدون أسعار وهمية أو صور مضللة.', 'Honest content—no fake prices or misleading media.'),
      featureCta: cta('شروط النشر', 'Listing rules', '/rules'),
      relatedArticleIds: ['hc_art_safety-report'],
    }),
    article({
      id: 'hc_art_how-buy',
      slug: 'how-to-buy-safely',
      categoryId: 'hc_cat_trade',
      status: 'published',
      title: bi('كيف تشتري بأمان', 'How to buy safely'),
      description: bi('ابحث، قارن، تواصل داخل المنصة، ثم عاين قبل أي تحويل.', 'Search, compare, message on-platform, inspect before payment.'),
      steps: [
        { id: 'st1', title: bi('فلترة السوق', 'Filter the market'), body: bi('استخدم دليل الإعلانات والسلالة والمدينة.', 'Use the listings directory with breed and city filters.') },
        { id: 'st2', title: bi('تواصل مع المربي', 'Contact the seller'), body: bi('رسائل رِفاد أو قنوات التواصل الظاهرة في الإعلان.', 'RIFAD messages or contact channels shown on the listing.') },
        { id: 'st3', title: bi('معاينة ميدانية', 'Field inspection'), body: bi('لا تحوّل مبالغ كبيرة قبل مطابقة الوصف مع الحالة الفعلية.', 'Avoid large transfers before the animal matches the listing.') },
      ],
      featureCta: cta('دليل الإعلانات', 'Listings directory', '/listings'),
      relatedArticleIds: ['hc_art_messages', 'hc_art_safety-report'],
    }),
    article({
      id: 'hc_art_how-sell',
      slug: 'how-to-sell',
      categoryId: 'hc_cat_trade',
      status: 'published',
      title: bi('خطوات البيع عبر المنصة', 'Selling through the platform'),
      description: bi('انشر، أجب على الاستفسارات، وسجّل البيعة عند الاكتمال لتفعيل عمولة البيع إن انطبقت.', 'Publish, answer inquiries, and record completed sales for commission when applicable.'),
      relatedArticleIds: ['hc_art_commission-overview', 'hc_art_publish-listing'],
      featureCta: cta('كيف يعمل السوق', 'How it works', '/how'),
    }),
    article({
      id: 'hc_art_verify-breeder',
      slug: 'breeder-verification',
      categoryId: 'hc_cat_breeders',
      status: 'published',
      title: bi('توثيق المربي والمراح', 'Breeder & ranch verification'),
      description: bi('طلب توثيق يعرض شارة «مربي موثق» بعد مراجعة بيانات المراح.', 'Verification requests show a verified badge after ranch data review.'),
      featureCta: cta('دليل المربين', 'Breeder directory', '/breeders'),
      relatedArticleIds: ['hc_art_breeder-profile'],
    }),
    article({
      id: 'hc_art_breeder-profile',
      slug: 'breeder-profile-tips',
      categoryId: 'hc_cat_breeders',
      status: 'published',
      title: bi('تحسين ملف المربي', 'Improve your breeder profile'),
      description: bi('اسم مراح واضح، تخصص السلالة، ومدينة دقيقة تساعد المشترين على العثور لك.', 'Clear ranch name, breed specialty, and accurate city help buyers find you.'),
      featureCta: cta('حسابي › الملف', 'Dashboard profile', '/dashboard'),
    }),
    article({
      id: 'hc_art_commission-overview',
      slug: 'commission-after-sale',
      categoryId: 'hc_cat_commission',
      status: 'published',
      title: bi('عمولة البيع بعد إتمام الصفقة', 'Sales commission after a completed sale'),
      description: bi(
        'النشر الأساسي مجاني؛ تُستحق عمولة بنسبة {{commission_rate}}% على المبيعات المكتملة عبر المنصة فقط (ما لم ينطبق إعفاء ترويجي).',
        'Basic publishing is free; a {{commission_rate}}% service fee applies to completed on-platform sales only (unless a promo exemption applies).'
      ),
      sections: [
        {
          id: 's1',
          heading: bi('كيف أُسجّل البيعة؟', 'How do I record a sale?'),
          paragraphs: blocks(
            ['من لوحة التحكم › العمولة والمالية عند تأكيد البيع عبر رِفاد.'],
            ['From Dashboard › Commission & financials when the sale completed via RIFAD.']
          ),
        },
      ],
      featureCta: cta('صفحة العمولة', 'Commission page', '/commission'),
      relatedArticleIds: ['hc_art_commission-pay', 'hc_art_promo-exempt'],
    }),
    article({
      id: 'hc_art_commission-pay',
      slug: 'submit-commission-payment',
      categoryId: 'hc_cat_commission',
      status: 'published',
      title: bi('تسجيل تحويل العمولة', 'Submit commission transfer'),
      description: bi('أدخل مرجع التحويل والمبلغ مطابقاً للعمولة المستحقة من لوحة التحكم—لا يوجد دفع إلكتروني مدمج داخل التطبيق.', 'Enter transfer reference and amount matching the due commission from your dashboard—no built-in card checkout.'),
      featureCta: cta('العمولة والمالية', 'Commission & financials', '/commission'),
    }),
    article({
      id: 'hc_art_promo-exempt',
      slug: 'commission-promo-exemption',
      categoryId: 'hc_cat_commission',
      status: 'published',
      title: bi('إعفاءات العمولة الترويجية', 'Promotional commission exemptions'),
      description: bi(
        'قد يشمل البرنامج الترويجي أياماً أو عمليات بيع أولى معفاة—تفاصيل العرض الحالية تظهر في صفحة الباقات ولوحة التحكم.',
        'Promo programs may include free days or first sales exempt—current offer details appear on pricing and your dashboard.'
      ),
      featureCta: cta('الباقات والأسعار', 'Pricing & plans', '/pricing'),
    }),
    article({
      id: 'hc_art_subscriptions',
      slug: 'subscription-plans',
      categoryId: 'hc_cat_subs',
      status: 'published',
      title: bi('باقات الإبراز والاشتراك', 'Featured & subscription plans'),
      description: bi('باقات اختيارية لإبراز الإعلانات وزيادة الظهور—الأسعار المعروضة في صفحة الباقات هي المرجع.', 'Optional plans to feature listings; pricing page amounts are authoritative.'),
      featureCta: cta('الباقات', 'View plans', '/pricing'),
    }),
    article({
      id: 'hc_art_messages',
      slug: 'using-messages',
      categoryId: 'hc_cat_messages',
      status: 'published',
      title: bi('الرسائل والمحادثات', 'Messages & conversations'),
      description: bi('افتح المحادثات من الإعلان أو من لوحة التحكم › الرسائل للاحتفاظ بسجل واضح.', 'Open chats from a listing or Dashboard › Messages to keep a clear record.'),
      featureCta: cta('الرسائل', 'Messages', '/messages'),
    }),
    article({
      id: 'hc_art_safety-report',
      slug: 'report-suspicious-listing',
      categoryId: 'hc_cat_safety',
      status: 'published',
      title: bi('الإبلاغ عن إعلان أو سلوك', 'Report a listing or behavior'),
      description: bi('استخدم زر الإبلاغ في صفحة الإعلان أو تواصل مع الدعم مع رابط الإعلان.', 'Use Report on the listing page or contact support with the listing link.'),
      featureCta: cta('تواصل مع الدعم', 'Contact support', '/contact'),
    }),
    article({
      id: 'hc_art_tools-overview',
      slug: 'rifad-calculators',
      categoryId: 'hc_cat_tools',
      status: 'published',
      title: bi('حاسبات رِفاد المساعدة', 'RIFAD helper calculators'),
      description: bi('أدوات تقديرية للأوزان، الحمل، الولائم، تكلفة النقل، وتخطيط العلف—للتخطيط فقط وليست عروض بيع.', 'Planning tools for weights, gestation, feast portions, transport cost, and feed—estimates only, not purchase offers.'),
      sections: [
        {
          id: 's1',
          heading: bi('الأدوات المتاحة', 'Available tools'),
          paragraphs: blocks(
            ['حاسبة الأوزان، حاسبة الحمل، مخطط الولائم، حاسبة النقل، مخطط الأعلاف.'],
            ['Weight calculator, gestation calculator, feast planner, transport calculator, feed planner.']
          ),
        },
      ],
      relatedArticleIds: ['hc_art_transport-tool', 'hc_art_weights-tool'],
    }),
    article({
      id: 'hc_art_weights-tool',
      slug: 'weight-calculator-help',
      categoryId: 'hc_cat_tools',
      status: 'published',
      title: bi('حاسبة الأوزان', 'Weight calculator'),
      description: bi('تقدير وزن تقريبي حسب السلالة والقياسات المدخلة.', 'Approximate weight estimate from breed and measurements.'),
      featureCta: cta('فتح الحاسبة', 'Open calculator', '/weights'),
    }),
    article({
      id: 'hc_art_transport-tool',
      slug: 'transport-calculator-help',
      categoryId: 'hc_cat_tools',
      status: 'published',
      title: bi('حاسبة تكلفة النقل', 'Transport cost calculator'),
      description: bi('تقدير مسافة وتكلفة تقريبية للنقل—اتفق التفاصيل مع مزود الخدمة مباشرة.', 'Rough distance and cost estimate—confirm details with your carrier.'),
      featureCta: cta('حاسبة النقل', 'Transport calculator', '/transport-calculator'),
    }),
    article({
      id: 'hc_art_browser-issues',
      slug: 'browser-and-cache',
      categoryId: 'hc_cat_tech',
      status: 'published',
      title: bi('مشاكل العرض أو التحديث', 'Display or update issues'),
      description: bi('جرب تحديث الصفحة، مسح التخزين المؤقت، أو متصفحاً محدثاً. محتوى المساعدة يُحمّل من إصدار المنصة المنشور.', 'Try refresh, clear cache, or an updated browser. Help content loads from the published platform version.'),
      featureCta: cta('تواصل فني', 'Technical contact', '/contact'),
    }),
  ];

  const faqs: HelpFaqItem[] = [
    {
      id: 'hc_faq_free_list',
      categoryId: 'hc_cat_listings',
      status: 'published',
      scheduledAt: null,
      order: 1,
      question: bi('هل نشر الإعلان مجاني؟', 'Is listing free?'),
      answer: bi(
        'نعم، النشر القياسي مجاني. عمولة البيع تُستحق بعد بيعة مكتملة عبر المنصة وفق السياسة الحالية.',
        'Yes, standard publishing is free. Sales commission applies after a completed on-platform sale per current policy.'
      ),
    },
    {
      id: 'hc_faq_commission_rate',
      categoryId: 'hc_cat_commission',
      status: 'published',
      scheduledAt: null,
      order: 2,
      question: bi('ما نسبة عمولة البيع؟', 'What is the sales commission rate?'),
      answer: bi(
        'النسبة المعتمدة حالياً هي {{commission_rate}}% من مبلغ البيع المسجّل—راجع صفحة العمولة للتفاصيل والإعفاءات.',
        'The current rate is {{commission_rate}}% of the recorded sale amount—see the commission page for exemptions.'
      ),
    },
    {
      id: 'hc_faq_payment_gateway',
      categoryId: 'hc_cat_trade',
      status: 'published',
      scheduledAt: null,
      order: 3,
      question: bi('هل يوجد دفع إلكتروني داخل التطبيق؟', 'Is there in-app electronic payment?'),
      answer: bi(
        'لا. الاتفاق والدفع يتم مباشرة بين المشتري والبائع. تسجّل عمولة البيع يدوياً عند اكتمال الصفقة عبر المنصة.',
        'No. Payment is arranged directly between buyer and seller. You record sales commission manually after an on-platform sale.'
      ),
    },
    {
      id: 'hc_faq_verify_time',
      categoryId: 'hc_cat_breeders',
      status: 'published',
      scheduledAt: null,
      order: 4,
      question: bi('كم يستغرق توثيق المربي؟', 'How long does breeder verification take?'),
      answer: bi(
        'يعتمد على اكتمال البيانات ومراجعة الفريق. ستصلك حالة الطلب في لوحة التحكم.',
        'It depends on complete ranch data and team review. Track status in your dashboard.'
      ),
    },
    {
      id: 'hc_faq_featured',
      categoryId: 'hc_cat_subs',
      status: 'published',
      scheduledAt: null,
      order: 5,
      question: bi('ما الفرق بين الإعلان العادي والمميز؟', 'Standard vs featured listing?'),
      answer: bi(
        'الإعلان المميز يحصل على ترتيب وظهور أوسع ضمن الباقة المختارة—الأسعار في صفحة الباقات.',
        'Featured listings get broader placement per the plan you choose—see pricing page.'
      ),
    },
    {
      id: 'hc_faq_contact_seller',
      categoryId: 'hc_cat_messages',
      status: 'published',
      scheduledAt: null,
      order: 6,
      question: bi('كيف أتواصل مع البائع؟', 'How do I contact a seller?'),
      answer: bi(
        'من صفحة الإعلان عبر الرسائل أو أزرار التواصل الظاهرة (واتساب/اتصال) إن وُجدت.',
        'From the listing via messages or shown contact buttons (WhatsApp/call) when available.'
      ),
    },
  ];

  return {
    homeHeading: bi('كيف يمكننا مساعدتك؟', 'How can we help you?'),
    homeTitle: bi('مركز المساعدة', 'Help Center'),
    popularArticleIds: [
      'hc_art_welcome',
      'hc_art_publish-listing',
      'hc_art_commission-overview',
      'hc_art_how-buy',
      'hc_art_verify-breeder',
      'hc_art_tools-overview',
    ],
    categories,
    articles,
    faqs,
    onboarding: {
      enabled: true,
      steps: [
        {
          id: 'hc_ob_first_listing',
          enabled: true,
          tourId: 'first-listing',
          title: bi('أول إعلان لك', 'Your first listing'),
          body: bi('ابدأ من «أضف إعلان» وأكمل المواصفات الأساسية.', 'Start at Add listing and fill the core specs.'),
          targetPath: '/add',
        },
        {
          id: 'hc_ob_account',
          enabled: true,
          tourId: 'account-center',
          title: bi('لوحة التحكم', 'Account center'),
          body: bi('تابع إعلاناتك ورسائلك والعمولة من مكان واحد.', 'Track listings, messages, and commission in one place.'),
          targetPath: '/dashboard',
        },
        {
          id: 'hc_ob_breeder',
          enabled: true,
          tourId: 'breeder-profile',
          title: bi('ملف المربي', 'Breeder profile'),
          body: bi('حدّث بيانات المراح واطلب التوثيق عند الجاهزية.', 'Update ranch details and request verification when ready.'),
          targetPath: '/dashboard',
        },
        {
          id: 'hc_ob_search',
          enabled: true,
          tourId: 'search-filters',
          title: bi('البحث والفلاتر', 'Search & filters'),
          body: bi('جرّب فلاتر السلالة والمنطقة في دليل الإعلانات.', 'Try breed and region filters in the listings directory.'),
          targetPath: '/listings',
        },
      ],
    },
  };
}

export function isHelpItemLive(status: HelpPublishStatus, scheduledAt: string | null, nowMs: number): boolean {
  if (status === 'archived' || status === 'draft') return false;
  if (status === 'scheduled' && scheduledAt) {
    const t = Date.parse(scheduledAt);
    if (Number.isFinite(t) && t > nowMs) return false;
  }
  return status === 'published' || status === 'scheduled';
}

export function publishedHelpArticles(doc: HelpCenterDoc | null | undefined, nowMs = Date.now()): HelpArticle[] {
  if (!doc) return [];
  return doc.articles.filter((a) => isHelpItemLive(a.status, a.scheduledAt, nowMs));
}

export function publishedHelpFaqs(doc: HelpCenterDoc | null | undefined, nowMs = Date.now()): HelpFaqItem[] {
  if (!doc) return [];
  return doc.faqs
    .filter((f) => isHelpItemLive(f.status, f.scheduledAt, nowMs))
    .sort((a, b) => a.order - b.order);
}

export function helpArticleBySlug(
  doc: HelpCenterDoc | null | undefined,
  slug: string,
  nowMs = Date.now()
): HelpArticle | null {
  const normalized = slug.trim().toLowerCase();
  return publishedHelpArticles(doc, nowMs).find((a) => a.slug.toLowerCase() === normalized) ?? null;
}

export function helpCategoryBySlug(doc: HelpCenterDoc | null | undefined, slug: string): HelpCategory | null {
  const normalized = slug.trim().toLowerCase();
  return (doc?.categories ?? []).find((c) => c.visible && c.slug.toLowerCase() === normalized) ?? null;
}

export function visibleHelpCategories(doc: HelpCenterDoc | null | undefined): HelpCategory[] {
  return [...(doc?.categories ?? [])].filter((c) => c.visible).sort((a, b) => a.order - b.order);
}

export function articlesForCategory(
  doc: HelpCenterDoc | null | undefined,
  categoryId: string,
  nowMs = Date.now()
): HelpArticle[] {
  return publishedHelpArticles(doc, nowMs).filter((a) => a.categoryId === categoryId);
}

export interface HelpSearchHit {
  kind: 'article' | 'faq';
  id: string;
  slug?: string;
  categoryId: string;
  titleAr: string;
  titleEn: string;
  excerptAr: string;
  excerptEn: string;
}

function tokenize(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function articleSearchText(a: HelpArticle): string {
  const parts = [
    a.title.ar,
    a.title.en,
    a.description.ar,
    a.description.en,
    ...a.sections.flatMap((s) => [
      blocksToPlainText(s.paragraphs.ar),
      blocksToPlainText(s.paragraphs.en),
      s.heading.ar,
      s.heading.en,
    ]),
    ...a.steps.flatMap((s) => [s.title.ar, s.title.en, s.body.ar, s.body.en]),
  ];
  return parts.join(' ');
}

export function searchHelpCenter(
  doc: HelpCenterDoc | null | undefined,
  query: string,
  options: { categorySlug?: string | null; nowMs?: number; limit?: number } = {}
): HelpSearchHit[] {
  const nowMs = options.nowMs ?? Date.now();
  const limit = options.limit ?? 40;
  const tokens = tokenize(query);
  if (!doc || tokens.length === 0) return [];

  let categoryId: string | null = null;
  if (options.categorySlug) {
    const cat = helpCategoryBySlug(doc, options.categorySlug);
    categoryId = cat?.id ?? null;
  }

  const hits: Array<HelpSearchHit & { score: number }> = [];

  for (const a of publishedHelpArticles(doc, nowMs)) {
    if (categoryId && a.categoryId !== categoryId) continue;
    const bag = tokenize(articleSearchText(a));
    let score = 0;
    for (const t of tokens) {
      if (tokenize(`${a.title.ar} ${a.title.en}`).includes(t)) score += 3;
      if (bag.includes(t)) score += 2;
    }
    if (score > 0) {
      hits.push({
        kind: 'article',
        id: a.id,
        slug: a.slug,
        categoryId: a.categoryId,
        titleAr: a.title.ar,
        titleEn: a.title.en,
        excerptAr: a.description.ar.slice(0, 200),
        excerptEn: a.description.en.slice(0, 200),
        score,
      });
    }
  }

  for (const f of publishedHelpFaqs(doc, nowMs)) {
    if (categoryId && f.categoryId !== categoryId) continue;
    const bag = tokenize(`${f.question.ar} ${f.question.en} ${f.answer.ar} ${f.answer.en}`);
    let score = 0;
    for (const t of tokens) {
      if (bag.includes(t)) score += 2;
    }
    if (score > 0) {
      hits.push({
        kind: 'faq',
        id: f.id,
        categoryId: f.categoryId,
        titleAr: f.question.ar,
        titleEn: f.question.en,
        excerptAr: f.answer.ar.slice(0, 200),
        excerptEn: f.answer.en.slice(0, 200),
        score,
      });
    }
  }

  hits.sort((x, y) => y.score - x.score);
  return hits.slice(0, limit);
}

export function helpArticlePath(slug: string): string {
  return `/help/a/${encodeURIComponent(slug)}`;
}

export function helpCategoryPath(slug: string): string {
  return `/help/c/${encodeURIComponent(slug)}`;
}

export function applyHelpContentTokens(
  text: string,
  tokens: { commissionRatePercent: number }
): string {
  const rate = String(tokens.commissionRatePercent);
  return text.replace(/\{\{commission_rate\}\}/g, rate).replace(/\{\{commissionRatePercent\}\}/g, rate);
}