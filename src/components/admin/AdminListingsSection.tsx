import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  Breed,
  Category,
  Listing,
  ListingStatus,
  Region,
  SellerProfile,
} from '../../types/marketplace';
import { api } from '../../lib/api';
import { formatPriceSar, formatRelativeArabicTime, formatStatusLabel } from '../../lib/format';
import { Modal } from '../Modal';
import { SafeImage } from '../SafeImage';

interface AdminListingsSectionProps {
  allListings: Listing[];
  categories: Category[];
  breeds: Breed[];
  regions: Region[];
  sellers: SellerProfile[];
  listingBusyId: string | null;
  isEn?: boolean;
  onSelectListing: (listing: Listing) => void;
  onApproveListing: (listingId: string) => Promise<void>;
  onOpenRejectListing: (listing: Listing) => void;
  onRefreshData?: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const ALL_STATUSES: Array<{ value: 'all' | ListingStatus; labelAr: string; labelEn: string }> = [
  { value: 'Pending', labelAr: 'قيد المراجعة', labelEn: 'Pending' },
  { value: 'Published', labelAr: 'منشور', labelEn: 'Published' },
  { value: 'Rejected', labelAr: 'مرفوض', labelEn: 'Rejected' },
  { value: 'Sold', labelAr: 'مباع', labelEn: 'Sold' },
  { value: 'Expired', labelAr: 'منتهي', labelEn: 'Expired' },
  { value: 'Draft', labelAr: 'مسودة', labelEn: 'Draft' },
  { value: 'all', labelAr: 'الكل', labelEn: 'All' },
];

function listingStatusColor(status: ListingStatus): string {
  switch (status) {
    case 'Published':
    case 'Sold':
      return 'text-[var(--admin-pos)]';
    case 'Pending':
      return 'text-[var(--admin-warn)]';
    case 'Rejected':
      return 'text-[var(--admin-neg)]';
    default:
      return 'text-[var(--color-muted)]';
  }
}

export function AdminListingsSection({
  allListings,
  categories,
  breeds,
  regions,
  sellers,
  listingBusyId,
  isEn = false,
  onSelectListing,
  onApproveListing,
  onOpenRejectListing,
  onRefreshData,
  onNotify,
}: AdminListingsSectionProps) {
  const t = (ar: string, en: string) => (isEn ? en : ar);
  const locale = isEn ? 'en' : 'ar';

  const [statusFilter, setStatusFilter] = useState<'all' | ListingStatus>('Pending');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(25);

  const [editTarget, setEditTarget] = useState<Listing | null>(null);
  const [editStatus, setEditStatus] = useState<ListingStatus>('Published');
  const [editFeatured, setEditFeatured] = useState(false);
  const [editSubCategoryId, setEditSubCategoryId] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Listing | null>(null);
  const [deleting, setDeleting] = useState(false);

  const mainCategories = useMemo(
    () => categories.filter((c) => c.parentId === null),
    [categories]
  );
  const subCategories = useMemo(
    () => categories.filter((c) => c.parentId !== null),
    [categories]
  );

  const sellerMap = useMemo(
    () => new Map(sellers.map((s) => [s.userId, s.displayName])),
    [sellers]
  );
  const breedMap = useMemo(
    () => new Map(breeds.map((b) => [b.id, b.name])),
    [breeds]
  );
  const regionMap = useMemo(
    () => new Map(regions.map((r) => [r.id, r.name])),
    [regions]
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allListings.length };
    for (const item of allListings) {
      counts[item.status] = (counts[item.status] || 0) + 1;
    }
    return counts;
  }, [allListings]);

  const filteredListings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allListings.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
      if (featuredOnly && !item.isFeatured) return false;
      if (q) {
        const sName = sellerMap.get(item.sellerId) || '';
        const bName = breedMap.get(item.breedId) || '';
        const rName = regionMap.get(item.regionId) || '';
        const hay = `${item.title} ${item.id} ${sName} ${bName} ${rName} ${item.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allListings, statusFilter, categoryFilter, featuredOnly, search, sellerMap, breedMap, regionMap]);

  const visibleListings = filteredListings.slice(0, visibleLimit);

  const openEditModal = (listing: Listing) => {
    setEditTarget(listing);
    setEditStatus(listing.status);
    setEditFeatured(Boolean(listing.isFeatured));
    setEditSubCategoryId(listing.subCategoryId || '');
    setEditError('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || savingEdit) return;
    setSavingEdit(true);
    setEditError('');
    try {
      await api.adminUpdateListing(editTarget.id, {
        status: editStatus,
        isFeatured: editFeatured,
        subCategoryId: editSubCategoryId || null,
      });
      await onRefreshData?.();
      onNotify?.(t(`Updated listing "${editTarget.title}"`, `تم تحديث بيانات الإعلان «${editTarget.title}»`));
      setEditTarget(null);
    } catch (err: any) {
      setEditError(err?.message || t('Failed to save changes', 'تعذر حفظ التعديلات على الإعلان'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.adminDeleteListing(deleteTarget.id);
      await onRefreshData?.();
      onNotify?.(t(`Deleted listing "${deleteTarget.title}"`, `تم حذف الإعلان «${deleteTarget.title}»`));
      setDeleteTarget(null);
    } catch (err: any) {
      onNotify?.(err?.message || t('Failed to delete listing', 'تعذر حذف الإعلان'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Underline Status Navigation */}
      <div className="flex items-center gap-5 border-b border-[var(--color-border)] overflow-x-auto no-scrollbar">
        {ALL_STATUSES.map((tab) => {
          const count = statusCounts[tab.value] || 0;
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setStatusFilter(tab.value);
                setVisibleLimit(25);
              }}
              className={`pb-2.5 text-[12.5px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-b-2 transition-colors ${
                active
                  ? 'border-[var(--color-green)] text-[var(--color-ink)] font-semibold'
                  : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)] font-medium'
              }`}
            >
              <span>{isEn ? tab.labelEn : tab.labelAr}</span>
              <span className="tabular-nums text-[11px] text-[var(--color-subtle)]">
                {count.toLocaleString('en-US')}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter Toolbar */}
      <div className="mirbah-card p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
        <div className="md:col-span-6 relative">
          <Search
            size={14}
            className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--color-subtle)] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleLimit(25);
            }}
            placeholder={t(
              'بحث بالعنوان، البائع، السلالة، المنطقة أو المعرّف...',
              'Search title, seller, breed, region, or ID...'
            )}
            className="w-full h-9 ps-9 pe-3 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setVisibleLimit(25);
            }}
            aria-label={t('تصفية حسب الفئة الرئيسية', 'Filter by category')}
            className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[12.5px] font-medium"
          >
            <option value="all">{t('كل الفئات الرئيسية', 'All categories')}</option>
            {mainCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3 flex items-center justify-end">
          <button
            type="button"
            onClick={() => setFeaturedOnly((prev) => !prev)}
            aria-pressed={featuredOnly}
            className={`w-full md:w-auto h-9 px-3 rounded-md border text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              featuredOnly
                ? 'border-[var(--color-gold)] bg-[var(--color-gold-soft)] text-[var(--color-ink)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <Sparkles size={13} className={featuredOnly ? 'text-[var(--color-gold-ink)]' : ''} aria-hidden="true" />
            <span>{t('المميزة فقط', 'Featured only')}</span>
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="mirbah-card overflow-hidden">
        {visibleListings.length === 0 ? (
          <div className="py-12 px-4 text-center text-[12.5px] text-[var(--color-muted)]">
            {t('لا توجد إعلانات مطابقة لمعايير البحث الحالية.', 'No listings match the current filters.')}
          </div>
        ) : (
          <>
            <div className="hidden lg:block overflow-x-auto">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th className="text-start">{t('الإعلان', 'LISTING')}</th>
                    <th className="text-start">{t('البائع والمنطقة', 'BREEDER & REGION')}</th>
                    <th className="text-start">{t('الفئة والسلالة', 'CATEGORY & BREED')}</th>
                    <th className="text-end">{t('السعر', 'PRICE')}</th>
                    <th className="text-start">{t('الحالة', 'STATUS')}</th>
                    <th className="text-end">{t('الإجراءات', 'ACTIONS')}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleListings.map((listing) => {
                    const sName = sellerMap.get(listing.sellerId) || t('مربي', 'Breeder');
                    const rName = regionMap.get(listing.regionId) || '';
                    const bName = breedMap.get(listing.breedId) || t('غير محدد', 'Unspecified');
                    const catName =
                      (listing.subCategoryId && categoryMap.get(listing.subCategoryId)) ||
                      categoryMap.get(listing.categoryId) ||
                      '';
                    return (
                      <tr key={listing.id}>
                        <td>
                          <div className="flex items-center gap-3 min-w-0 max-w-xs">
                            <SafeImage
                              src={listing.images?.[0]?.url}
                              alt={listing.title}
                              className="w-10 h-10 rounded-md object-cover border border-[var(--color-border)] bg-[var(--color-cream)] shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-[var(--color-ink)] truncate">
                                {listing.title}
                              </p>
                              <p className="text-[11px] text-[var(--color-subtle)] tabular-nums mt-0.5">
                                {listing.id} · {formatRelativeArabicTime(listing.createdAt, locale)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td>
                          <p className="font-medium text-[var(--color-ink)]">{sName}</p>
                          <p className="text-[11.5px] text-[var(--color-subtle)]">
                            {rName ? `${rName} · ` : ''}{listing.city}
                          </p>
                        </td>
                        <td>
                          <p className="text-[var(--color-ink)] font-medium">{bName}</p>
                          <p className="text-[11.5px] text-[var(--color-subtle)]">{catName}</p>
                        </td>
                        <td className="text-end font-semibold text-[var(--color-ink)] tabular-nums whitespace-nowrap">
                          {formatPriceSar(listing.priceAmount, locale)}
                        </td>
                        <td>
                          <div className="space-y-0.5">
                            <span className={`block text-[12px] font-medium ${listingStatusColor(listing.status)}`}>
                              {formatStatusLabel(listing.status, locale)}
                            </span>
                            {listing.isFeatured && (
                              <span className="block text-[11px] text-[var(--color-gold-ink)]">
                                {t('مميز', 'Featured')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectListing(listing)}
                              className="h-7 px-2 rounded-md border border-[var(--color-border)] hover:bg-[var(--color-cream)] text-[11.5px] font-medium text-[var(--color-ink)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ExternalLink size={12} aria-hidden="true" />
                              <span>{t('عرض', 'View')}</span>
                            </button>
                            {(listing.status === 'Pending' || listing.status === 'Rejected') && (
                              <button
                                type="button"
                                disabled={listingBusyId === listing.id}
                                onClick={() => onApproveListing(listing.id)}
                                className="h-7 px-2.5 rounded-md bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] disabled:opacity-50 text-white text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 size={12} aria-hidden="true" />
                                <span>{t('اعتماد', 'Approve')}</span>
                              </button>
                            )}
                            {listing.status === 'Pending' && (
                              <button
                                type="button"
                                disabled={listingBusyId === listing.id}
                                onClick={() => onOpenRejectListing(listing)}
                                className="h-7 px-2.5 rounded-md border border-[var(--admin-neg)]/30 bg-[var(--admin-neg-bg)] text-[var(--admin-neg)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                              >
                                <XCircle size={12} aria-hidden="true" />
                                <span>{t('رفض', 'Reject')}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(listing)}
                              className="h-7 w-7 rounded-md border border-[var(--color-border)] hover:bg-[var(--color-cream)] text-[var(--color-muted)] hover:text-[var(--color-ink)] inline-flex items-center justify-center cursor-pointer"
                              aria-label={t(`تعديل ${listing.title}`, `Edit ${listing.title}`)}
                            >
                              <Pencil size={12} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(listing)}
                              aria-label={t(`حذف ${listing.title}`, `Delete ${listing.title}`)}
                              className="h-7 w-7 rounded-md border border-[var(--color-border)] hover:bg-[var(--admin-neg-bg)] text-[var(--color-muted)] hover:text-[var(--admin-neg)] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 size={12} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="lg:hidden divide-y divide-[var(--color-border)]">
              {visibleListings.map((listing) => {
                const sName = sellerMap.get(listing.sellerId) || t('مربي', 'Breeder');
                const rName = regionMap.get(listing.regionId) || '';
                const bName = breedMap.get(listing.breedId) || '';
                return (
                  <div key={`mob-${listing.id}`} className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <SafeImage
                        src={listing.images?.[0]?.url}
                        alt={listing.title}
                        className="w-12 h-12 rounded-md object-cover border border-[var(--color-border)] bg-[var(--color-cream)] shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-[13px] font-semibold text-[var(--color-ink)] line-clamp-2">
                          {listing.title}
                        </p>
                        <p className="text-[12px] text-[var(--color-muted)] tabular-nums">
                          {formatPriceSar(listing.priceAmount, locale)} ·{' '}
                          <span className={listingStatusColor(listing.status)}>
                            {formatStatusLabel(listing.status, locale)}
                          </span>
                        </p>
                        <p className="text-[11px] text-[var(--color-subtle)]">
                          {sName} · {bName} · {rName}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectListing(listing)}
                        className="h-8 px-2.5 rounded-md border border-[var(--color-border)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink size={12} aria-hidden="true" />
                        <span>{t('عرض', 'View')}</span>
                      </button>
                      {(listing.status === 'Pending' || listing.status === 'Rejected') && (
                        <button
                          type="button"
                          disabled={listingBusyId === listing.id}
                          onClick={() => onApproveListing(listing.id)}
                          className="h-8 px-2.5 rounded-md bg-[var(--color-green)] text-white text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 size={12} aria-hidden="true" />
                          <span>{t('اعتماد', 'Approve')}</span>
                        </button>
                      )}
                      {listing.status === 'Pending' && (
                        <button
                          type="button"
                          disabled={listingBusyId === listing.id}
                          onClick={() => onOpenRejectListing(listing)}
                          className="h-8 px-2.5 rounded-md border border-[var(--admin-neg)]/30 bg-[var(--admin-neg-bg)] text-[var(--admin-neg)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle size={12} aria-hidden="true" />
                          <span>{t('رفض', 'Reject')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(listing)}
                        className="h-8 px-2.5 rounded-md border border-[var(--color-border)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil size={12} aria-hidden="true" />
                        <span>{t('تعديل', 'Edit')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(listing)}
                        className="h-8 px-2.5 rounded-md border border-[var(--admin-neg)]/30 text-[var(--admin-neg)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={12} aria-hidden="true" />
                        <span>{t('حذف', 'Delete')}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {filteredListings.length > visibleLimit && (
          <div className="p-3.5 border-t border-[var(--color-border)] text-center">
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 25)}
              className="h-8 px-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] text-[12px] font-medium cursor-pointer"
            >
              {t(
                `عرض المزيد (${filteredListings.length - visibleLimit} إعلان متبقٍ)`,
                `Load more (${filteredListings.length - visibleLimit} remaining)`
              )}
            </button>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={t('تعديل خصائص الإعلان إدارياً', 'Edit listing settings')}
        subtitle={editTarget?.title}
        size="md"
      >
        {editTarget && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            {editError && (
              <p className="p-2.5 rounded-md bg-[var(--admin-neg-bg)] border border-[var(--admin-neg)]/30 text-[12px] text-[var(--admin-neg)]">
                {editError}
              </p>
            )}

            <div>
              <label className="block text-[12px] font-semibold mb-1.5">
                {t('حالة الإعلان', 'Listing status')}
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as ListingStatus)}
                className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
              >
                <option value="Published">{t('منشور (Published)', 'Published')}</option>
                <option value="Pending">{t('قيد المراجعة (Pending)', 'Pending')}</option>
                <option value="Rejected">{t('مرفوض (Rejected)', 'Rejected')}</option>
                <option value="Sold">{t('مباع (Sold)', 'Sold')}</option>
                <option value="Expired">{t('منتهي (Expired)', 'Expired')}</option>
                <option value="Draft">{t('مسودة (Draft)', 'Draft')}</option>
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1.5">
                {t('الفئة الفرعية', 'Sub-category')}
              </label>
              <select
                value={editSubCategoryId}
                onChange={(e) => setEditSubCategoryId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
              >
                <option value="">{t('— بدون فئة فرعية —', '— None —')}</option>
                {subCategories.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer p-3 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)]">
              <input
                type="checkbox"
                checked={editFeatured}
                onChange={(e) => setEditFeatured(e.target.checked)}
                className="w-4 h-4 accent-[#103D35]"
              />
              <span className="text-[12.5px] font-medium text-[var(--color-ink)]">
                {t('تمييز الإعلان في صدارة السوق', 'Feature this listing at top of marketplace')}
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="h-9 px-3.5 rounded-md border border-[var(--color-border)] text-[12px] font-medium cursor-pointer"
              >
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="h-9 px-4 rounded-md bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] disabled:opacity-50 text-white text-[12px] font-medium cursor-pointer"
              >
                {savingEdit ? t('جاري الحفظ...', 'Saving...') : t('حفظ التعديلات', 'Save changes')}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={t('تأكيد حذف الإعلان', 'Delete listing')}
        subtitle={deleteTarget?.title}
        size="md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-[13px] text-[var(--color-muted)] leading-relaxed">
              {t(
                'سيتم حذف الإعلان بشكل نهائي وفك ارتباط الصور المرفقة به مع توثيق العملية في سجل التدقيق.',
                'This listing will be permanently deleted and logged in the audit trail.'
              )}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 px-3.5 rounded-md border border-[var(--color-border)] text-[12px] font-medium cursor-pointer"
              >
                {t('تراجع', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteConfirm}
                className="h-9 px-4 rounded-md bg-[var(--admin-neg)] hover:opacity-90 disabled:opacity-50 text-white text-[12px] font-medium cursor-pointer"
              >
                {deleting ? t('جاري الحذف...', 'Deleting...') : t('حذف نهائياً', 'Delete permanently')}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
