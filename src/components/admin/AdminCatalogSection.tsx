import { useMemo, useState } from 'react';
import { Layers, Pencil, Plus, Search, Sparkles, Tag, Trash2, TrendingUp } from 'lucide-react';
import type { Breed, Category, IndicativePrice } from '../../types/marketplace';
import { api } from '../../lib/api';
import { formatPriceSar } from '../../lib/format';
import { Modal } from '../Modal';

interface AdminCatalogSectionProps {
  categories: Category[];
  breeds: Breed[];
  indicativePrices: IndicativePrice[];
  onCreateBreed: (payload: {
    name: string;
    categoryId: string;
    origin: string;
    summary: string;
    avgWeightKg: string;
    priceRangeSar: string;
  }) => Promise<void>;
  onCreateSubCategory: (payload: {
    name: string;
    parentId: string;
    description: string;
    keywords: string;
  }) => Promise<void>;
  onUpdateSubCategory: (
    id: string,
    payload: {
      name: string;
      parentId: string;
      description: string;
      keywords: string;
    }
  ) => Promise<void>;
  onDeleteSubCategory: (id: string) => Promise<void>;
  onAutoCategorizeListings: (payload?: {
    listingId?: string;
    subCategoryId?: string;
  }) => Promise<void>;
  onRefreshData?: () => Promise<void>;
  onNotify?: (message: string) => void;
}

type CatalogSubTab = 'subcategories' | 'breeds' | 'prices';

export function AdminCatalogSection({
  categories,
  breeds,
  indicativePrices,
  onCreateBreed,
  onCreateSubCategory,
  onUpdateSubCategory,
  onDeleteSubCategory,
  onAutoCategorizeListings,
  onRefreshData,
  onNotify,
}: AdminCatalogSectionProps) {
  const [tab, setTab] = useState<CatalogSubTab>('subcategories');

  const mainCategories = useMemo(
    () => categories.filter((c) => c.parentId === null),
    [categories]
  );
  const subCategories = useMemo(
    () => categories.filter((c) => c.parentId !== null),
    [categories]
  );

  // Sub-categories state
  const [subSearch, setSubSearch] = useState('');
  const [subParentFilter, setSubParentFilter] = useState('all');
  const [createSubOpen, setCreateSubOpen] = useState(false);
  const [subName, setSubName] = useState('');
  const [subParentId, setSubParentId] = useState(mainCategories[0]?.id || 'cat_sheep');
  const [subDescription, setSubDescription] = useState('');
  const [subKeywords, setSubKeywords] = useState('');
  const [editSubTarget, setEditSubTarget] = useState<Category | null>(null);
  const [deleteSubTarget, setDeleteSubTarget] = useState<Category | null>(null);
  const [subSaving, setSubSaving] = useState(false);
  const [subError, setSubError] = useState('');
  const [autoRunning, setAutoRunning] = useState(false);

  // Breeds state
  const [breedModalOpen, setBreedModalOpen] = useState(false);
  const [editBreedTarget, setEditBreedTarget] = useState<Breed | null>(null);
  const [deleteBreedTarget, setDeleteBreedTarget] = useState<Breed | null>(null);
  const [breedName, setBreedName] = useState('');
  const [breedCatId, setBreedCatId] = useState(mainCategories[0]?.id || 'cat_sheep');
  const [breedOrigin, setBreedOrigin] = useState('');
  const [breedSummary, setBreedSummary] = useState('');
  const [breedAvgWeight, setBreedAvgWeight] = useState('');
  const [breedPriceRange, setBreedPriceRange] = useState('');
  const [breedSaving, setBreedSaving] = useState(false);
  const [breedError, setBreedError] = useState('');

  // Indicative Prices state
  const [priceSearch, setPriceSearch] = useState('');
  const [priceModalOpen, setPriceModalOpen] = useState(false);
  const [editPriceTarget, setEditPriceTarget] = useState<IndicativePrice | null>(null);
  const [deletePriceTarget, setDeletePriceTarget] = useState<IndicativePrice | null>(null);
  const [priceBreedId, setPriceBreedId] = useState(breeds[0]?.id || '');
  const [priceAgeGroup, setPriceAgeGroup] = useState('');
  const [priceRegionNote, setPriceRegionNote] = useState('');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [priceAvg, setPriceAvg] = useState('');
  const [priceTrend, setPriceTrend] = useState<'up' | 'down' | 'stable'>('stable');
  const [priceSaving, setPriceSaving] = useState(false);
  const [priceError, setPriceError] = useState('');

  const filteredSubs = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return subCategories.filter((c) => {
      if (subParentFilter !== 'all' && c.parentId !== subParentFilter) return false;
      if (q) {
        const hay = `${c.name} ${c.description || ''} ${(c.keywords || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [subCategories, subParentFilter, subSearch]);

  const filteredPrices = useMemo(() => {
    const q = priceSearch.trim().toLowerCase();
    return indicativePrices.filter((item) => {
      if (!q) return true;
      return `${item.breedName} ${item.categoryName} ${item.regionNote} ${item.ageGroup}`
        .toLowerCase()
        .includes(q);
    });
  }, [indicativePrices, priceSearch]);

  const openCreateSub = () => {
    setEditSubTarget(null);
    setSubName('');
    setSubParentId(mainCategories[0]?.id || 'cat_sheep');
    setSubDescription('');
    setSubKeywords('');
    setSubError('');
    setCreateSubOpen(true);
  };

  const openEditSub = (cat: Category) => {
    setEditSubTarget(cat);
    setSubName(cat.name);
    setSubParentId(cat.parentId || 'cat_sheep');
    setSubDescription(cat.description || '');
    setSubKeywords((cat.keywords || []).join(', '));
    setSubError('');
    setCreateSubOpen(true);
  };

  const handleSaveSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim() || subSaving) return;
    setSubSaving(true);
    setSubError('');
    try {
      const payload = {
        name: subName.trim(),
        parentId: subParentId,
        description: subDescription.trim(),
        keywords: subKeywords.trim(),
      };
      if (editSubTarget) {
        await onUpdateSubCategory(editSubTarget.id, payload);
      } else {
        await onCreateSubCategory(payload);
      }
      setCreateSubOpen(false);
    } catch (err: any) {
      setSubError(err?.message || 'تعذر حفظ الفئة الفرعية');
    } finally {
      setSubSaving(false);
    }
  };

  const handleDeleteSub = async () => {
    if (!deleteSubTarget || subSaving) return;
    setSubSaving(true);
    try {
      await onDeleteSubCategory(deleteSubTarget.id);
      setDeleteSubTarget(null);
    } catch (err: any) {
      onNotify?.(err?.message || 'تعذر حذف الفئة الفرعية');
    } finally {
      setSubSaving(false);
    }
  };

  const handleRunAutoCategorize = async () => {
    if (autoRunning) return;
    setAutoRunning(true);
    try {
      await onAutoCategorizeListings({});
    } finally {
      setAutoRunning(false);
    }
  };

  const openCreateBreed = () => {
    setEditBreedTarget(null);
    setBreedName('');
    setBreedCatId(mainCategories[0]?.id || 'cat_sheep');
    setBreedOrigin('');
    setBreedSummary('');
    setBreedAvgWeight('');
    setBreedPriceRange('');
    setBreedError('');
    setBreedModalOpen(true);
  };

  const openEditBreed = (breed: Breed) => {
    setEditBreedTarget(breed);
    setBreedName(breed.name);
    setBreedCatId(breed.categoryId);
    setBreedOrigin(breed.origin);
    setBreedSummary(breed.summary);
    setBreedAvgWeight(breed.avgWeightKg);
    setBreedPriceRange(breed.priceRangeSar);
    setBreedError('');
    setBreedModalOpen(true);
  };

  const handleSaveBreed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (breedSaving) return;
    setBreedSaving(true);
    setBreedError('');
    try {
      const payload = {
        name: breedName.trim(),
        categoryId: breedCatId,
        origin: breedOrigin.trim(),
        summary: breedSummary.trim(),
        avgWeightKg: breedAvgWeight.trim(),
        priceRangeSar: breedPriceRange.trim(),
      };
      if (editBreedTarget) {
        await api.updateBreed(editBreedTarget.id, payload);
        await onRefreshData?.();
        onNotify?.(`تم تحديث السلالة «${payload.name}»`);
      } else {
        await onCreateBreed(payload);
      }
      setBreedModalOpen(false);
    } catch (err: any) {
      setBreedError(err?.message || 'تعذر حفظ بيانات السلالة');
    } finally {
      setBreedSaving(false);
    }
  };

  const handleDeleteBreed = async () => {
    if (!deleteBreedTarget || breedSaving) return;
    setBreedSaving(true);
    try {
      await api.deleteBreed(deleteBreedTarget.id);
      await onRefreshData?.();
      onNotify?.(`تم حذف السلالة «${deleteBreedTarget.name}»`);
      setDeleteBreedTarget(null);
    } catch (err: any) {
      onNotify?.(err?.message || 'تعذر حذف السلالة');
      setDeleteBreedTarget(null);
    } finally {
      setBreedSaving(false);
    }
  };

  const openCreatePrice = () => {
    setEditPriceTarget(null);
    setPriceBreedId(breeds[0]?.id || '');
    setPriceAgeGroup('جذع (4 - 6 أشهر)');
    setPriceRegionNote('الرياض والقصيم والشرقية');
    setPriceMin('');
    setPriceMax('');
    setPriceAvg('');
    setPriceTrend('stable');
    setPriceError('');
    setPriceModalOpen(true);
  };

  const openEditPrice = (item: IndicativePrice) => {
    setEditPriceTarget(item);
    setPriceBreedId(item.breedId);
    setPriceAgeGroup(item.ageGroup);
    setPriceRegionNote(item.regionNote);
    setPriceMin(String(item.minPrice));
    setPriceMax(String(item.maxPrice));
    setPriceAvg(String(item.avgPrice));
    setPriceTrend(item.trend);
    setPriceError('');
    setPriceModalOpen(true);
  };

  const handleSavePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (priceSaving) return;
    setPriceSaving(true);
    setPriceError('');
    try {
      const selectedBreed = breeds.find((b) => b.id === priceBreedId);
      const selectedCategoryName =
        categories.find((c) => c.id === selectedBreed?.categoryId)?.name || 'الأغنام';
      const payload = {
        breedId: priceBreedId,
        ageGroup: priceAgeGroup.trim(),
        minPrice: Number(priceMin),
        maxPrice: Number(priceMax),
        avgPrice: priceAvg.trim() ? Number(priceAvg) : undefined,
        trend: priceTrend,
        regionNote: priceRegionNote.trim() || undefined,
        categoryName: selectedCategoryName,
      };
      if (editPriceTarget) {
        await api.updateIndicativePrice(editPriceTarget.id, payload);
        onNotify?.('تم تحديث السعر الاسترشادي بنجاح');
      } else {
        await api.createIndicativePrice(payload);
        onNotify?.('تمت إضافة السعر الاسترشادي الجديد');
      }
      await onRefreshData?.();
      setPriceModalOpen(false);
    } catch (err: any) {
      setPriceError(err?.message || 'تعذر حفظ السعر الاسترشادي');
    } finally {
      setPriceSaving(false);
    }
  };

  const handleDeletePrice = async () => {
    if (!deletePriceTarget || priceSaving) return;
    setPriceSaving(true);
    try {
      await api.deleteIndicativePrice(deletePriceTarget.id);
      await onRefreshData?.();
      onNotify?.('تم حذف السعر الاسترشادي');
      setDeletePriceTarget(null);
    } catch (err: any) {
      onNotify?.(err?.message || 'تعذر حذف السعر الاسترشادي');
    } finally {
      setPriceSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'subcategories' as const, label: `الفئات الفرعية (${subCategories.length})`, icon: Layers },
          { key: 'breeds' as const, label: `السلالات المعتمدة (${breeds.length})`, icon: Tag },
          { key: 'prices' as const, label: `الأسعار الاسترشادية (${indicativePrices.length})`, icon: TrendingUp },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[var(--color-green)] text-white border-[var(--color-green)]'
                  : 'bg-[var(--color-surface)] text-[var(--color-ink)] border-[var(--color-border)] hover:border-[var(--color-border)]'
              }`}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'subcategories' && (
        <div className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
              <div className="relative flex-1">
                <Search
                  size={15}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={subSearch}
                  onChange={(e) => setSubSearch(e.target.value)}
                  placeholder="بحث في الفئات الفرعية أو الكلمات المفتاحية..."
                  className="w-full h-11 pr-9 pl-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)]"
                />
              </div>
              <select
                value={subParentFilter}
                onChange={(e) => setSubParentFilter(e.target.value)}
                aria-label="تصفية حسب الفئة الأم"
                className="h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)]"
              >
                <option value="all">كل الفئات الرئيسية</option>
                {mainCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={autoRunning}
                onClick={handleRunAutoCategorize}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)] hover:bg-[var(--color-cream-hover)] text-xs font-bold text-[var(--color-green-ink)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>{autoRunning ? 'جاري التصنيف...' : 'تصنيف الإعلانات تلقائياً'}</span>
              </button>
              <button
                type="button"
                onClick={openCreateSub}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus size={14} aria-hidden="true" />
                <span>فئة فرعية جديدة</span>
              </button>
            </div>
          </div>

          <div className="hidden md:block overflow-x-auto border border-[var(--color-border)] rounded-xl">
            <table className="w-full text-right text-xs">
              <thead className="bg-[var(--color-cream)]/60 border-b border-[var(--color-border)] text-[var(--color-muted)] font-bold">
                <tr>
                  <th className="py-3 px-4">اسم الفئة الفرعية</th>
                  <th className="py-3 px-3">الفئة الأم</th>
                  <th className="py-3 px-3">الكلمات المفتاحية الذكية</th>
                  <th className="py-3 px-4 text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {filteredSubs.map((sub) => {
                  const parentName =
                    mainCategories.find((m) => m.id === sub.parentId)?.name || sub.parentId;
                  return (
                    <tr key={sub.id} className="hover:bg-[var(--color-cream)]/20">
                      <td className="py-3 px-4">
                        <p className="font-bold text-[var(--color-ink)]">{sub.name}</p>
                        {sub.description && (
                          <p className="text-[11px] text-[var(--color-muted)] mt-0.5">
                            {sub.description}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 font-medium text-[var(--color-green-ink)]">
                        {parentName}
                      </td>
                      <td className="py-3 px-3 text-[var(--color-muted)]">
                        {(sub.keywords || []).join('، ') || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditSub(sub)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--color-border)] hover:border-[var(--color-border)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                          >
                            <Pencil size={13} aria-hidden="true" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteSubTarget(sub)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-[var(--color-border)] border border-[var(--color-border)] rounded-xl">
            {filteredSubs.map((sub) => {
              const parentName =
                mainCategories.find((m) => m.id === sub.parentId)?.name || sub.parentId;
              return (
                <div key={`mob-${sub.id}`} className="p-4 space-y-2.5">
                  <div>
                    <p className="text-sm font-bold text-[var(--color-ink)]">{sub.name}</p>
                    <p className="text-xs text-[var(--color-green-ink)] font-medium">{parentName}</p>
                  </div>
                  {sub.description && (
                    <p className="text-xs text-[var(--color-muted)]">{sub.description}</p>
                  )}
                  {(sub.keywords || []).length > 0 && (
                    <p className="text-[11px] text-[var(--color-muted)]">
                      كلمات التصنيف: {(sub.keywords || []).join('، ')}
                    </p>
                  )}
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openEditSub(sub)}
                      className="min-h-[44px] flex-1 px-3 py-2 rounded-lg border border-[var(--color-border)] text-xs font-semibold cursor-pointer"
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteSubTarget(sub)}
                      className="min-h-[44px] flex-1 px-3 py-2 rounded-lg border border-red-300 text-red-700 dark:text-red-400 text-xs font-semibold cursor-pointer"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'breeds' && (
        <div className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-extrabold text-[var(--color-ink)]">
                دليل السلالات المعتمدة
              </h3>
              <p className="text-xs text-[var(--color-muted)]">
                إضافة وتعديل السلالات التي يختارها المربون عند نشر الإعلانات
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateBreed}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus size={14} aria-hidden="true" />
              <span>سلالة جديدة</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {breeds.map((breed) => {
              const catName = categories.find((c) => c.id === breed.categoryId)?.name || 'الأغنام';
              return (
                <div
                  key={breed.id}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-base font-extrabold text-[var(--color-ink)]">
                        {breed.name}
                      </p>
                      <span className="text-xs font-bold text-[var(--color-green-ink)]">
                        {catName}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-muted)]">
                      الموطن: {breed.origin} · الوزن: {breed.avgWeightKg} كجم
                    </p>
                    <p className="text-xs font-bold text-[var(--color-gold)] tabular-nums">
                      النطاق السعري: {breed.priceRangeSar} ر.س
                    </p>
                    <p className="text-xs text-[var(--color-muted)] line-clamp-2 leading-relaxed">
                      {breed.summary}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--color-border)]">
                    <button
                      type="button"
                      onClick={() => openEditBreed(breed)}
                      className="min-h-[40px] flex-1 px-3 py-1.5 rounded-lg border border-[var(--color-border)] hover:border-[var(--color-border)] text-xs font-semibold text-[var(--color-ink)] cursor-pointer inline-flex items-center justify-center gap-1"
                    >
                      <Pencil size={13} aria-hidden="true" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteBreedTarget(breed)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'prices' && (
        <div className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                size={15}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={priceSearch}
                onChange={(e) => setPriceSearch(e.target.value)}
                placeholder="بحث بالسلالة أو المنطقة أو العمر..."
                className="w-full h-11 pr-9 pl-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)]"
              />
            </div>

            <button
              type="button"
              onClick={openCreatePrice}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus size={14} aria-hidden="true" />
              <span>سعر استرشادي جديد</span>
            </button>
          </div>

          <div className="overflow-x-auto border border-[var(--color-border)] rounded-xl">
            <table className="w-full text-right text-xs">
              <thead className="bg-[var(--color-cream)]/60 border-b border-[var(--color-border)] text-[var(--color-muted)] font-bold">
                <tr>
                  <th className="py-3 px-4">السلالة</th>
                  <th className="py-3 px-3">الفئة العمرية</th>
                  <th className="py-3 px-3">ملاحظة المنطقة</th>
                  <th className="py-3 px-3">النطاق (ر.س)</th>
                  <th className="py-3 px-3">المتوسط</th>
                  <th className="py-3 px-3">الاتجاه</th>
                  <th className="py-3 px-4 text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {filteredPrices.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--color-cream)]/20">
                    <td className="py-3 px-4 font-bold text-[var(--color-ink)]">
                      {item.breedName}
                    </td>
                    <td className="py-3 px-3 text-[var(--color-muted)]">{item.ageGroup}</td>
                    <td className="py-3 px-3 text-[var(--color-ink)]">{item.regionNote || '—'}</td>
                    <td className="py-3 px-3 tabular-nums font-semibold text-[var(--color-ink)]">
                      {item.minPrice.toLocaleString('en-US')} — {item.maxPrice.toLocaleString('en-US')}
                    </td>
                    <td className="py-3 px-3 tabular-nums font-bold text-[var(--color-green-ink)]">
                      {formatPriceSar(item.avgPrice)}
                    </td>
                    <td className="py-3 px-3 font-semibold">
                      {item.trend === 'up' ? (
                        <span className="text-[var(--color-green-ink)]">صاعد ↑</span>
                      ) : item.trend === 'down' ? (
                        <span className="text-red-700 dark:text-red-400">هابط ↓</span>
                      ) : (
                        <span className="text-[var(--color-muted)]">مستقر —</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditPrice(item)}
                          className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                        >
                          <Pencil size={13} aria-hidden="true" />
                          <span>تعديل</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletePriceTarget(item)}
                          className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modals */}
      <Modal
        open={createSubOpen}
        onClose={() => setCreateSubOpen(false)}
        title={editSubTarget ? 'تعديل الفئة الفرعية' : 'إضافة فئة فرعية جديدة'}
        size="md"
      >
        <form onSubmit={handleSaveSub} className="space-y-4">
          {subError && (
            <p className="p-3 rounded-lg bg-red-50 text-xs text-red-700 border border-red-200">
              {subError}
            </p>
          )}
          <div>
            <label className="block text-xs font-bold mb-1.5">اسم الفئة الفرعية</label>
            <input
              type="text"
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              required
              className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1.5">الفئة الرئيسية</label>
            <select
              value={subParentId}
              onChange={(e) => setSubParentId(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
            >
              {mainCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1.5">الوصف</label>
            <textarea
              rows={2}
              value={subDescription}
              onChange={(e) => setSubDescription(e.target.value)}
              className="w-full p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1.5">
              كلمات مفتاحية للتصنيف الذكي (مفصولة بفاصلة)
            </label>
            <input
              type="text"
              value={subKeywords}
              onChange={(e) => setSubKeywords(e.target.value)}
              placeholder="مثال: ذبيحة, أضحية, جذع"
              className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateSubOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs font-semibold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={subSaving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--color-green)] text-white text-xs font-bold cursor-pointer"
            >
              {subSaving ? 'جاري الحفظ...' : 'حفظ'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteSubTarget)}
        onClose={() => setDeleteSubTarget(null)}
        title="حذف الفئة الفرعية"
        subtitle={deleteSubTarget?.name}
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--color-muted)]">
            سيتم حذف الفئة الفرعية وفك ارتباط الإعلانات المرتبطة بها تلقائياً.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteSubTarget(null)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs font-semibold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={subSaving}
              onClick={handleDeleteSub}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
            >
              تأكيد الحذف
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={breedModalOpen}
        onClose={() => setBreedModalOpen(false)}
        title={editBreedTarget ? 'تعديل بيانات السلالة' : 'إضافة سلالة جديدة'}
        size="md"
      >
        <form onSubmit={handleSaveBreed} className="space-y-4">
          {breedError && (
            <p className="p-3 rounded-lg bg-red-50 text-xs text-red-700 border border-red-200">
              {breedError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1.5">اسم السلالة</label>
              <input
                type="text"
                value={breedName}
                onChange={(e) => setBreedName(e.target.value)}
                required
                className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">الفئة الرئيسية</label>
              <select
                value={breedCatId}
                onChange={(e) => setBreedCatId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
              >
                {mainCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">الموطن</label>
              <input
                type="text"
                value={breedOrigin}
                onChange={(e) => setBreedOrigin(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">متوسط الوزن (كجم)</label>
              <input
                type="text"
                value={breedAvgWeight}
                onChange={(e) => setBreedAvgWeight(e.target.value)}
                placeholder="45 - 65"
                className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1.5">النطاق السعري (ر.س)</label>
            <input
              type="text"
              value={breedPriceRange}
              onChange={(e) => setBreedPriceRange(e.target.value)}
              placeholder="1,400 - 2,200"
              className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1.5">نبذة عن السلالة</label>
            <textarea
              rows={3}
              value={breedSummary}
              onChange={(e) => setBreedSummary(e.target.value)}
              className="w-full p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBreedModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs font-semibold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={breedSaving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--color-green)] text-white text-xs font-bold cursor-pointer"
            >
              {breedSaving ? 'جاري الحفظ...' : 'حفظ السلالة'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteBreedTarget)}
        onClose={() => setDeleteBreedTarget(null)}
        title="حذف السلالة"
        subtitle={deleteBreedTarget?.name}
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--color-muted)]">
            سيتم حذف السلالة نهائياً إذا لم تكن مرتبطة بإعلانات حالية في السوق.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteBreedTarget(null)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs font-semibold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={breedSaving}
              onClick={handleDeleteBreed}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
            >
              حذف السلالة
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={priceModalOpen}
        onClose={() => setPriceModalOpen(false)}
        title={editPriceTarget ? 'تعديل السعر الاسترشادي' : 'إضافة سعر استرشادي جديد'}
        size="md"
      >
        <form onSubmit={handleSavePrice} className="space-y-4">
          {priceError && (
            <p className="p-3 rounded-lg bg-red-50 text-xs text-red-700 border border-red-200">
              {priceError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1.5">السلالة</label>
              <select
                value={priceBreedId}
                onChange={(e) => setPriceBreedId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
              >
                {breeds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">الفئة العمرية</label>
              <input
                type="text"
                value={priceAgeGroup}
                onChange={(e) => setPriceAgeGroup(e.target.value)}
                required
                placeholder="مثال: جذع (4 - 6 أشهر)"
                className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1.5">ملاحظة النطاق الجغرافي / السوق</label>
            <input
              type="text"
              value={priceRegionNote}
              onChange={(e) => setPriceRegionNote(e.target.value)}
              placeholder="الرياض والقصيم والشرقية"
              className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1.5">الحد الأدنى (ر.س)</label>
              <input
                type="number"
                min={1}
                value={priceMin}
                onChange={(e) => setPriceMin(e.target.value)}
                required
                className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">الحد الأقصى (ر.س)</label>
              <input
                type="number"
                min={1}
                value={priceMax}
                onChange={(e) => setPriceMax(e.target.value)}
                required
                className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">المتوسط (اختياري)</label>
              <input
                type="number"
                min={1}
                value={priceAvg}
                onChange={(e) => setPriceAvg(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1.5">اتجاه السوق</label>
            <select
              value={priceTrend}
              onChange={(e) => setPriceTrend(e.target.value as 'up' | 'down' | 'stable')}
              className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm"
            >
              <option value="stable">مستقر</option>
              <option value="up">صاعد</option>
              <option value="down">هابط</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPriceModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs font-semibold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={priceSaving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--color-green)] text-white text-xs font-bold cursor-pointer"
            >
              {priceSaving ? 'جاري الحفظ...' : 'حفظ السعر'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deletePriceTarget)}
        onClose={() => setDeletePriceTarget(null)}
        title="حذف السعر الاسترشادي"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--color-muted)]">
            هل تريد حذف هذا السجل من مؤشر الأسعار الاسترشادية؟
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeletePriceTarget(null)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs font-semibold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={priceSaving}
              onClick={handleDeletePrice}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
            >
              تأكيد الحذف
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
