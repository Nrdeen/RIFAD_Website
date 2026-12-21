import type { Language } from './i18n';
import type { ListingStatus } from '../types/marketplace';

export interface StockGalleryOption {
  id: string;
  label: string;
  url: string;
}

export const STOCK_GALLERY_OPTIONS: StockGalleryOption[] = [
  {
    id: 'naimi',
    label: 'نعيمي',
    url: '/src/assets/images/breed_naimi_sheep_1794608169331.jpg',
  },
  {
    id: 'najdi',
    label: 'نجدي',
    url: '/src/assets/images/breed_najdi_sheep_1794608169810.jpg',
  },
  {
    id: 'harri',
    label: 'حري',
    url: '/src/assets/images/breed_harri_sheep_1794608169989.jpg',
  },
  {
    id: 'ardhi',
    label: 'عارضي',
    url: '/src/assets/images/breed_ardhi_goat_1794608169786.jpg',
  },
  {
    id: 'sawakni',
    label: 'سواكني',
    url: '/src/assets/images/breed_sawakni_camels_1794608171012.jpg',
  },
];

export function formatPriceSar(amount: number, lang: Language = 'ar'): string {
  const num = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = num.toLocaleString('en-US');
  return lang === 'en' ? `${formatted} SAR` : `${formatted} ر.س`;
}

export function formatRelativeArabicTime(
  isoString: string | undefined | null,
  nowOrLang?: number | Date | Language,
  langParam?: Language
): string {
  const lang: Language =
    langParam ?? (nowOrLang === 'ar' || nowOrLang === 'en' ? nowOrLang : 'ar');
  const nowMs =
    typeof nowOrLang === 'number'
      ? nowOrLang
      : nowOrLang instanceof Date
      ? nowOrLang.getTime()
      : Date.now();
  if (!isoString) return lang === 'en' ? 'Just now' : 'الآن';
  const time = Date.parse(isoString);
  if (!Number.isFinite(time)) return lang === 'en' ? 'Just now' : 'الآن';
  const diffSec = Math.max(0, Math.floor((nowMs - time) / 1000));

  if (lang === 'en') {
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour}h ago`;
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay < 30) return `${diffDay}d ago`;
    return new Date(time).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  if (diffSec < 60) return 'منذ لحظات';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin === 1) return 'منذ دقيقة';
  if (diffMin === 2) return 'منذ دقيقتين';
  if (diffMin <= 10) return `منذ ${diffMin} دقائق`;
  if (diffMin < 60) return `منذ ${diffMin} دقيقة`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour === 1) return 'منذ ساعة';
  if (diffHour === 2) return 'منذ ساعتين';
  if (diffHour <= 10) return `منذ ${diffHour} ساعات`;
  if (diffHour < 24) return `منذ ${diffHour} ساعة`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return 'أمس';
  if (diffDay === 2) return 'منذ يومين';
  if (diffDay <= 10) return `منذ ${diffDay} أيام`;
  if (diffDay < 30) return `منذ ${diffDay} يوماً`;
  return new Date(time).toLocaleDateString('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

export function formatStatusLabel(status: ListingStatus | string, lang: Language = 'ar'): string {
  if (lang === 'en') {
    switch (status) {
      case 'Published':
        return 'Published';
      case 'Pending':
        return 'Pending Review';
      case 'Rejected':
        return 'Rejected';
      case 'Sold':
        return 'Sold';
      case 'Expired':
        return 'Expired';
      case 'Draft':
        return 'Draft';
      default:
        return String(status);
    }
  }
  switch (status) {
    case 'Published':
      return 'منشور';
    case 'Pending':
      return 'قيد المراجعة';
    case 'Rejected':
      return 'مرفوض';
    case 'Sold':
      return 'مباع';
    case 'Expired':
      return 'منتهي';
    case 'Draft':
      return 'مسودة';
    default:
      return String(status);
  }
}
