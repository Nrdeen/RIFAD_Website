import type { MedallionEmblemKind } from '../components/HomeCategoriesSection';
import type { Language } from './i18n';
import type { DirectoryFilters } from './listing-search';

export interface SaudiSubBranch {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  filterPatch: Partial<DirectoryFilters>;
  isViewAll?: boolean;
}

export interface SaudiMainCategory {
  id: string;
  categoryId: string;
  emblem: MedallionEmblemKind;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  subtitleEn: string;
  filterPatch: Partial<DirectoryFilters>;
  subBranches: SaudiSubBranch[];
}

export const SAUDI_CATEGORY_TREE: SaudiMainCategory[] = [
  {
    id: 'cat_sheep',
    categoryId: 'cat_sheep',
    emblem: 'sheep',
    nameAr: 'الأغنام',
    nameEn: 'Sheep',
    subtitleAr: 'النعيمي · الحري · النجدي · السواكني',
    subtitleEn: 'Naimi · Harri · Najdi · Sawakni',
    filterPatch: { categoryId: 'cat_sheep' },
    subBranches: [
      {
        id: 'sheep_naimi',
        nameAr: 'النعيمي',
        nameEn: 'Naimi',
        descAr: 'أغنام النعيمي للذبائح والتربية',
        descEn: 'Naimi sheep for slaughter & breeding',
        filterPatch: { categoryId: 'cat_sheep', breedId: 'brd_naimi' },
      },
      {
        id: 'sheep_harri',
        nameAr: 'الحري',
        nameEn: 'Harri',
        descAr: 'أغنام الحري الحجازية الأصيلة',
        descEn: 'Authentic Hijazi Harri sheep',
        filterPatch: { categoryId: 'cat_sheep', breedId: 'brd_harri' },
      },
      {
        id: 'sheep_najdi',
        nameAr: 'النجدي',
        nameEn: 'Najdi',
        descAr: 'الأغنام النجدية الأصيلة للتربية والصنف',
        descEn: 'Authentic Najdi pedigree sheep',
        filterPatch: { categoryId: 'cat_sheep', breedId: 'brd_najdi' },
      },
      {
        id: 'sheep_sawakni',
        nameAr: 'السواكني',
        nameEn: 'Sawakni',
        descAr: 'أغنام السواكني المرباة محلياً للولائم',
        descEn: 'Locally raised Sawakni sheep',
        filterPatch: { categoryId: 'cat_sheep', breedId: 'brd_sawakni' },
      },
    ],
  },
  {
    id: 'cat_goats',
    categoryId: 'cat_goats',
    emblem: 'goat',
    nameAr: 'الماعز',
    nameEn: 'Goats',
    subtitleAr: 'عارضي · شامي · حجازي',
    subtitleEn: 'Ardhi · Shami · Hijazi',
    filterPatch: { categoryId: 'cat_goats' },
    subBranches: [
      {
        id: 'goats_ardhi',
        nameAr: 'عارضي',
        nameEn: 'Ardhi',
        descAr: 'الماعز العارضي الأصيل للإنتاج والصنف',
        descEn: 'Authentic Saudi Ardhi goats',
        filterPatch: { categoryId: 'cat_goats', breedId: 'brd_ardhi' },
      },
      {
        id: 'goats_shami',
        nameAr: 'شامي',
        nameEn: 'Shami',
        descAr: 'الماعز الشامي الحلوب وللإنتاج',
        descEn: 'Shami dairy & breeding goats',
        filterPatch: { categoryId: 'cat_goats', q: 'شامي' },
      },
      {
        id: 'goats_hijazi',
        nameAr: 'حجازي',
        nameEn: 'Hijazi',
        descAr: 'الماعز الحجازي والجبلي المميز',
        descEn: 'Hijazi & mountain goat breeds',
        filterPatch: { categoryId: 'cat_goats', q: 'حجازي' },
      },
    ],
  },
  {
    id: 'cat_camels',
    categoryId: 'cat_camels',
    emblem: 'camel',
    nameAr: 'الإبل',
    nameEn: 'Camels',
    subtitleAr: 'مغاتير · مجاهيم · حيران',
    subtitleEn: 'Maghateer · Majaheem · Heeran',
    filterPatch: { categoryId: 'cat_camels' },
    subBranches: [
      {
        id: 'camels_maghateer',
        nameAr: 'مغاتير',
        nameEn: 'Maghateer',
        descAr: 'إبل المغاتير والوضح الأصيلة',
        descEn: 'Purebred Maghateer camels',
        filterPatch: { categoryId: 'cat_camels', q: 'مغاتير' },
      },
      {
        id: 'camels_majaheem',
        nameAr: 'مجاهيم',
        nameEn: 'Majaheem',
        descAr: 'إبل المجاهيم والخلفات المنتجة',
        descEn: 'Majaheem & dairy camels',
        filterPatch: { categoryId: 'cat_camels', q: 'مجاهيم' },
      },
      {
        id: 'camels_heeran',
        nameAr: 'حيران',
        nameEn: 'Heeran',
        descAr: 'حيران وقعدان وحاشي للذبح والتربية',
        descEn: 'Young camels & calves',
        filterPatch: { categoryId: 'cat_camels', q: 'حيران' },
      },
    ],
  },
  {
    id: 'cat_cattle',
    categoryId: 'cat_cattle',
    emblem: 'cattle',
    nameAr: 'الأبقار',
    nameEn: 'Cattle',
    subtitleAr: 'عجول · بقر حليب · بقر لحم',
    subtitleEn: 'Calves · Dairy Cows · Beef Cattle',
    filterPatch: { categoryId: 'cat_cattle' },
    subBranches: [
      {
        id: 'cattle_calves',
        nameAr: 'عجول',
        nameEn: 'Calves',
        descAr: 'عجول تسمين وعجول بلدية',
        descEn: 'Fattening & local calves',
        filterPatch: { categoryId: 'cat_cattle', q: 'عجول' },
      },
      {
        id: 'cattle_dairy',
        nameAr: 'بقر حليب',
        nameEn: 'Dairy Cows',
        descAr: 'أبقار حلوب عالية الإدرار',
        descEn: 'High-yield dairy cows',
        filterPatch: { categoryId: 'cat_cattle', q: 'حلوب' },
      },
      {
        id: 'cattle_beef',
        nameAr: 'بقر لحم',
        nameEn: 'Beef Cattle',
        descAr: 'أبقار لحم جاهزة للتسمين والذبح',
        descEn: 'Beef cattle for meat production',
        filterPatch: { categoryId: 'cat_cattle', q: 'لحم' },
      },
    ],
  },
  {
    id: 'cat_breeding',
    categoryId: 'cat_breeding',
    emblem: 'rams',
    nameAr: 'فحول الإنتاج',
    nameEn: 'Breeding Rams',
    subtitleAr: 'فحول صنف وسلالات للإنتاج',
    subtitleEn: 'Purebred Sires & Production Stock',
    filterPatch: { categoryId: 'cat_breeding' },
    subBranches: [
      {
        id: 'breeding_pedigree',
        nameAr: 'فحول صنف ونخبة',
        nameEn: 'Pedigree Sires',
        descAr: 'فحول إنتاج بأعلى المواصفات',
        descEn: 'High-pedigree breeding sires',
        filterPatch: { categoryId: 'cat_breeding', subCategoryId: 'sub_show' },
      },
      {
        id: 'breeding_all',
        nameAr: 'جميع فحول الإنتاج',
        nameEn: 'All Breeding Sires',
        descAr: 'تصفح كافة الفحول المتاحة',
        descEn: 'Browse all breeding sires',
        filterPatch: { categoryId: 'cat_breeding' },
      },
    ],
  },
];

export function getSaudiCategoryText(
  category: SaudiMainCategory,
  lang: Language
): { name: string; subtitle: string } {
  return lang === 'en'
    ? { name: category.nameEn, subtitle: category.subtitleEn }
    : { name: category.nameAr, subtitle: category.subtitleAr };
}
