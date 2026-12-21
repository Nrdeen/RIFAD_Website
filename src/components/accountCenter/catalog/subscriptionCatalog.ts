/**
 * Preview-only compatibility shim.
 * The upstream GitHub repo (Nrdeen/tasmem) did not include src/components/accountCenter/data/.
 * Do NOT overwrite your original production file when integrating the hero redesign.
 */
import type { SubscriptionPlan } from '../types/account';

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'basic',
    nameAr: 'الأساسية',
    nameEn: 'Basic',
    audienceAr: 'للمشترين والبائعين الجدد',
    audienceEn: 'For new buyers and sellers',
    monthlySar: 0,
    yearlySar: 0,
    activeListingsLimit: '3',
    featuredCreditsAr: '—',
    featuredCreditsEn: '—',
    analyticsLevelAr: 'أساسي',
    analyticsLevelEn: 'Basic',
    verificationLabelAr: 'قياسي',
    verificationLabelEn: 'Standard',
    benefitsAr: ['نشر حتى 3 إعلانات نشطة'],
    benefitsEn: ['Post up to 3 active listings'],
  },
  {
    id: 'breeder_plus',
    nameAr: 'المربي بلس',
    nameEn: 'Breeder Plus',
    audienceAr: 'للمربين النشطين',
    audienceEn: 'For active breeders',
    monthlySar: 99,
    yearlySar: 990,
    activeListingsLimit: '25',
    featuredCreditsAr: '4 / شهر',
    featuredCreditsEn: '4 / month',
    analyticsLevelAr: 'متقدم',
    analyticsLevelEn: 'Advanced',
    verificationLabelAr: 'موثق',
    verificationLabelEn: 'Verified',
    benefitsAr: ['تحليلات الإعلانات والأولوية في العرض'],
    benefitsEn: ['Listing analytics and display priority'],
  },
  {
    id: 'enterprise',
    nameAr: 'المنشآت',
    nameEn: 'Enterprise',
    audienceAr: 'للمزارع الكبرى والوسطاء',
    audienceEn: 'For large farms and brokers',
    monthlySar: 299,
    yearlySar: 2990,
    activeListingsLimit: 'غير محدود',
    featuredCreditsAr: '15 / شهر',
    featuredCreditsEn: '15 / month',
    analyticsLevelAr: 'كامل',
    analyticsLevelEn: 'Full',
    verificationLabelAr: 'معتمد',
    verificationLabelEn: 'Priority Verified',
    benefitsAr: ['دعم مخصص وإدارة متعددة'],
    benefitsEn: ['Dedicated support and management'],
  },
];
