import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  Bell,
  Compass,
  CreditCard,
  Heart,
  LayoutDashboard,
  MessageSquare,
  Receipt,
  Settings,
  Store,
  User,
} from 'lucide-react';
import type { AccountRoute, Language, UserRole } from '../types/account';

export interface RouteMeta {
  id: AccountRoute;
  path: string;
  labelAr: string;
  labelEn: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  icon: LucideIcon;
  group: 'main' | 'selling' | 'account';
  allowedRoles: UserRole[];
}

export const ACCOUNT_ROUTES: RouteMeta[] = [
  {
    id: 'overview',
    path: '/account/overview',
    labelAr: 'نظرة عامة',
    labelEn: 'Overview',
    titleAr: 'نظرة عامة',
    titleEn: 'Overview',
    subtitleAr: 'ملخص نشاطك، إعلاناتك، الرسائل الأخيرة، والمستحقات القائمة.',
    subtitleEn: 'Summary of your activity, listings, recent messages, and dues.',
    icon: LayoutDashboard,
    group: 'main',
    allowedRoles: ['buyer', 'seller', 'breeder', 'admin'],
  },
  {
    id: 'profile',
    path: '/account/profile',
    labelAr: 'الملف الشخصي والتوثيق',
    labelEn: 'Profile & Verification',
    titleAr: 'الملف الشخصي والتوثيق',
    titleEn: 'Profile & Verification',
    subtitleAr: 'بياناتك الأساسية، معلومات التواصل، وحالة توثيق الهوية والمربّي.',
    subtitleEn: 'Personal details, contact information, and identity or breeder verification.',
    icon: User,
    group: 'main',
    allowedRoles: ['buyer', 'seller', 'breeder', 'admin'],
  },
  {
    id: 'messages',
    path: '/account/messages',
    labelAr: 'الرسائل',
    labelEn: 'Messages',
    titleAr: 'الرسائل',
    titleEn: 'Messages',
    subtitleAr: 'تواصل مباشر ومرتبط بالإعلانات مع المشترين والمربّين.',
    subtitleEn: 'Direct listing-linked conversations with buyers and breeders.',
    icon: MessageSquare,
    group: 'main',
    allowedRoles: ['buyer', 'seller', 'breeder', 'admin'],
  },
  {
    id: 'favorites',
    path: '/account/favorites',
    labelAr: 'المفضلة',
    labelEn: 'Favorites',
    titleAr: 'المفضلة',
    titleEn: 'Favorites',
    subtitleAr: 'الإعلانات التي قمت بحفظها للمتابعة والمقارنة لاحقاً.',
    subtitleEn: 'Listings saved for quick follow-up and comparison.',
    icon: Heart,
    group: 'main',
    allowedRoles: ['buyer', 'seller', 'breeder', 'admin'],
  },
  {
    id: 'halali',
    path: '/account/halali',
    labelAr: 'إحصائيات حلالي',
    labelEn: 'Halali Analytics',
    titleAr: 'إحصائيات حلالي',
    titleEn: 'Halali Analytics',
    subtitleAr: 'مؤشرات الأداء والمشاهدات واتجاهات الطلب على إعلاناتك.',
    subtitleEn: 'Performance metrics, listing reach, and demand trends across your stock.',
    icon: Compass,
    group: 'selling',
    allowedRoles: ['seller', 'breeder', 'admin'],
  },
  {
    id: 'seller',
    path: '/account/seller',
    labelAr: 'إدارة إعلاناتي',
    labelEn: 'My Listings',
    titleAr: 'إدارة إعلاناتي',
    titleEn: 'My Listings',
    subtitleAr: 'متابعة الإعلانات النشطة والمعلقة والمباعة والمؤرشفة.',
    subtitleEn: 'Manage active, pending, sold, and archived livestock listings.',
    icon: Store,
    group: 'selling',
    allowedRoles: ['seller', 'breeder', 'admin'],
  },
  {
    id: 'reports',
    path: '/account/reports',
    labelAr: 'التقارير والتحليلات',
    labelEn: 'Reports & Analytics',
    titleAr: 'التقارير والتحليلات',
    titleEn: 'Reports & Analytics',
    subtitleAr: 'ملخصات الأداء وتوزيع المبيعات حسب الفئة والفترة الزمنية.',
    subtitleEn: 'Performance summaries and sales distribution by category and period.',
    icon: BarChart3,
    group: 'selling',
    allowedRoles: ['seller', 'breeder', 'admin'],
  },
  {
    id: 'subscription',
    path: '/account/subscription',
    labelAr: 'الاشتراكات والباقات',
    labelEn: 'Subscriptions & Plans',
    titleAr: 'الاشتراكات والباقات',
    titleEn: 'Subscriptions & Plans',
    subtitleAr: 'تفاصيل عضويتك الحالية ومقارنة الباقات المتاحة في رِفاد.',
    subtitleEn: 'Current membership overview and comparison of available RIFAD plans.',
    icon: CreditCard,
    group: 'account',
    allowedRoles: ['buyer', 'seller', 'breeder', 'admin'],
  },
  {
    id: 'dues',
    path: '/account/dues',
    labelAr: 'المستحقات والعمولات',
    labelEn: 'Dues & Commissions',
    titleAr: 'المستحقات والعمولات',
    titleEn: 'Dues & Commissions',
    subtitleAr: 'متابعة عمولات البيع، المبالغ القائمة، وسجل العمليات المالية.',
    subtitleEn: 'Track sale commissions, outstanding balances, and transaction history.',
    icon: Receipt,
    group: 'account',
    allowedRoles: ['buyer', 'seller', 'breeder', 'admin'],
  },
  {
    id: 'notifications',
    path: '/account/notifications',
    labelAr: 'الإشعارات',
    labelEn: 'Notifications',
    titleAr: 'الإشعارات',
    titleEn: 'Notifications',
    subtitleAr: 'تنبيهات الرسائل، مراجعة الإعلانات، والمستحقات المالية.',
    subtitleEn: 'Alerts for messages, listing reviews, and financial dues.',
    icon: Bell,
    group: 'account',
    allowedRoles: ['buyer', 'seller', 'breeder', 'admin'],
  },
  {
    id: 'settings',
    path: '/account/settings',
    labelAr: 'الإعدادات والأمان',
    labelEn: 'Settings & Security',
    titleAr: 'الإعدادات والأمان',
    titleEn: 'Settings & Security',
    subtitleAr: 'تفضيلات الحساب، اللغة، الخصوصية، كلمة المرور، والجلسات النشطة.',
    subtitleEn: 'Account preferences, language, privacy, password, and active sessions.',
    icon: Settings,
    group: 'account',
    allowedRoles: ['buyer', 'seller', 'breeder', 'admin'],
  },
];

export function getRouteMeta(id: AccountRoute): RouteMeta {
  return ACCOUNT_ROUTES.find((r) => r.id === id) ?? ACCOUNT_ROUTES[0];
}

export function getNavGroups(lang: Language) {
  return {
    main: lang === 'ar' ? 'الحساب' : 'Account',
    selling: lang === 'ar' ? 'إدارة الحلال والمبيعات' : 'Livestock & Sales',
    account: lang === 'ar' ? 'الاشتراكات والإعدادات' : 'Subscriptions & Settings',
  };
}
