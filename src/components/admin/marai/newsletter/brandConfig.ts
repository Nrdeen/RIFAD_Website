/** Central newsletter brand styling (not trial logo assets). */
export const newsletterBrand = {
  nameAr: 'مرباح',
  nameEn: 'Mirbah',
  accent: '#4E3B29',
  surface: '#F5EFE4',
  border: '#E8DCC8',
};

export const templatePresets = [
  {
    key: 'news',
    nameAr: 'أخبار',
    nameEn: 'News',
    subjectAr: 'آخر الأخبار من مرباح',
    subjectEn: 'Latest news from Mirbah',
    htmlAr: '<p dir="rtl">محتوى الخبر…</p>',
    htmlEn: '<p>News body…</p>',
  },
  {
    key: 'announcements',
    nameAr: 'إعلانات',
    nameEn: 'Announcements',
    subjectAr: 'إعلان مهم',
    subjectEn: 'Important announcement',
    htmlAr: '<p dir="rtl">تفاصيل الإعلان…</p>',
    htmlEn: '<p>Announcement details…</p>',
  },
  {
    key: 'promotions',
    nameAr: 'عروض',
    nameEn: 'Promotions',
    subjectAr: 'عرض خاص للمشتركين',
    subjectEn: 'Subscriber offer',
    htmlAr: '<p dir="rtl">تفاصيل العرض…</p>',
    htmlEn: '<p>Offer details…</p>',
  },
  {
    key: 'services',
    nameAr: 'خدمات',
    nameEn: 'Services',
    subjectAr: 'خدمات جديدة على المنصة',
    subjectEn: 'New platform services',
    htmlAr: '<p dir="rtl">وصف الخدمة…</p>',
    htmlEn: '<p>Service description…</p>',
  },
] as const;