import { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  Eye,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Store,
} from 'lucide-react';
import { formatNumber, formatSar } from '../catalog/format';
import type { Language, ListingStatus, LivestockListing } from '../types/account';
import { ConfirmDialog } from '../dialogs/AccountDialogs';
import { AccountListingCard } from '../adapters/AccountListingCard';
import {
  Button,
  Card,
  EmptyState,
  Pagination,
  SafeImage,
  SearchInput,
  SegmentedTabs,
  StatTile,
  StatusText,
} from '../ui/Primitives';
import type { StatusTone } from '../ui/Primitives';

interface SellerPageProps {
  lang: Language;
  listings: LivestockListing[];
  onCreate: () => void;
  onEdit: (listing: LivestockListing) => void;
  onChangeStatus: (id: string, status: ListingStatus) => void;
}

type StatusFilter = 'all' | ListingStatus;

const PAGE_SIZE = 5;

export function SellerPage({
  lang,
  listings,
  onCreate,
  onEdit,
  onChangeStatus,
}: SellerPageProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [page, setPage] = useState(1);
  const [pendingAction, setPendingAction] = useState<{
    listing: LivestockListing;
    targetStatus: ListingStatus;
  } | null>(null);

  const counts = useMemo(
    () => ({
      all: listings.length,
      active: listings.filter((l) => l.status === 'active').length,
      pending: listings.filter((l) => l.status === 'pending').length,
      sold: listings.filter((l) => l.status === 'sold').length,
      archived: listings.filter((l) => l.status === 'archived').length,
    }),
    [listings]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return listings.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (!q) return true;
      return (
        l.titleAr.toLowerCase().includes(q) ||
        l.titleEn.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q) ||
        l.cityAr.toLowerCase().includes(q) ||
        l.cityEn.toLowerCase().includes(q) ||
        l.breedAr.toLowerCase().includes(q) ||
        l.breedEn.toLowerCase().includes(q)
      );
    });
  }, [listings, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const statusMeta = (status: ListingStatus): { tone: StatusTone; label: string } => {
    const map: Record<ListingStatus, { tone: StatusTone; ar: string; en: string }> = {
      active: { tone: 'success', ar: 'نشط', en: 'Active' },
      pending: { tone: 'warning', ar: 'قيد المراجعة', en: 'Pending' },
      sold: { tone: 'gold', ar: 'مباع', en: 'Sold' },
      archived: { tone: 'neutral', ar: 'مؤرشف', en: 'Archived' },
    };
    return { tone: map[status].tone, label: map[status][lang] };
  };

  const totalPortfolioSar = listings
    .filter((l) => l.status === 'active' || l.status === 'pending')
    .reduce((sum, l) => sum + l.priceSar, 0);

  const renderCardGrid = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {paginated.map((item) => {
        const meta = statusMeta(item.status);
        return (
          <AccountListingCard
            key={item.id}
            listing={item}
            lang={lang}
            variant="compact-row"
            statusSlot={<StatusText tone={meta.tone} label={meta.label} />}
            footerMeta={
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                {formatNumber(item.views)}
              </span>
            }
            footerAction={
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  className="text-[#4E3B29] hover:text-[#34271D] font-medium cursor-pointer"
                >
                  {lang === 'ar' ? 'تعديل' : 'Edit'}
                </button>
                {item.status !== 'archived' && (
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({ listing: item, targetStatus: 'archived' })
                    }
                    className="text-[#8F2F28] hover:underline cursor-pointer"
                  >
                    {lang === 'ar' ? 'أرشفة' : 'Archive'}
                  </button>
                )}
              </div>
            }
          />
        );
      })}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Compact Seller Summary */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-3.5">
        <StatTile
          label={lang === 'ar' ? 'الإعلانات النشطة' : 'Active listings'}
          value={formatNumber(counts.active)}
          meta={lang === 'ar' ? 'ظاهرة للمشترين الآن' : 'Live on marketplace'}
          icon={<Store className="w-4 h-4" strokeWidth={1.75} />}
        />
        <StatTile
          label={lang === 'ar' ? 'قيد المراجعة' : 'Pending review'}
          value={formatNumber(counts.pending)}
          meta={lang === 'ar' ? 'بانتظار الاعتماد' : 'Awaiting approval'}
          icon={<Clock className="w-4 h-4" strokeWidth={1.75} />}
          highlight={counts.pending > 0}
        />
        <StatTile
          label={lang === 'ar' ? 'الإعلانات المباعة' : 'Sold listings'}
          value={formatNumber(counts.sold)}
          meta={lang === 'ar' ? 'مكتملة البيع' : 'Completed deals'}
          icon={<CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />}
        />
        <StatTile
          label={lang === 'ar' ? 'قيمة المعروض الحالي' : 'Open stock value'}
          value={formatSar(totalPortfolioSar, lang)}
          meta={lang === 'ar' ? 'نشط + قيد المراجعة' : 'Active + pending'}
          icon={<Receipt className="w-4 h-4" strokeWidth={1.75} />}
        />
      </div>

      {/* Controls & Listing Collection */}
      <Card>
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <SegmentedTabs<StatusFilter>
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
              options={[
                { id: 'all', label: lang === 'ar' ? 'الكل' : 'All', count: counts.all },
                { id: 'active', label: lang === 'ar' ? 'نشط' : 'Active', count: counts.active },
                { id: 'pending', label: lang === 'ar' ? 'معلّق' : 'Pending', count: counts.pending },
                { id: 'sold', label: lang === 'ar' ? 'مباع' : 'Sold', count: counts.sold },
                { id: 'archived', label: lang === 'ar' ? 'مؤرشف' : 'Archived', count: counts.archived },
              ]}
            />
            <Button onClick={onCreate}>
              <Plus className="w-4 h-4" strokeWidth={2} />
              <span>{lang === 'ar' ? 'إضافة إعلان' : 'Add listing'}</span>
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <SearchInput
              lang={lang}
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder={
                lang === 'ar'
                  ? 'ابحث بعنوان الإعلان أو الرمز أو المدينة...'
                  : 'Search by title, code, breed, or city...'
              }
              className="sm:w-80"
            />

            {/* View mode switcher (desktop/tablet; mobile defaults to cards automatically) */}
            <div className="hidden md:inline-flex items-center gap-1 p-1 bg-[#FAF9F6] border border-[#E5E0D6] rounded-lg self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label={lang === 'ar' ? 'عرض جدول' : 'Table view'}
                className={`h-8 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  viewMode === 'table'
                    ? 'bg-white text-[#29251F] border border-[#E2DDD3] shadow-xs'
                    : 'text-[#6E675C] hover:text-[#29251F]'
                }`}
              >
                <List className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{lang === 'ar' ? 'جدول' : 'Table'}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label={lang === 'ar' ? 'عرض بطاقات' : 'Card view'}
                className={`h-8 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#29251F] border border-[#E2DDD3] shadow-xs'
                    : 'text-[#6E675C] hover:text-[#29251F]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{lang === 'ar' ? 'بطاقات' : 'Cards'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Listing Results */}
        <div className="mt-5">
          {paginated.length === 0 ? (
            <EmptyState
              icon={<Store className="w-5 h-5" strokeWidth={1.75} />}
              title={lang === 'ar' ? 'لا توجد إعلانات مطابقة' : 'No matching listings'}
              description={
                lang === 'ar'
                  ? 'جرّب تعديل خيارات البحث أو أضف إعلاناً جديداً إلى قائمتك.'
                  : 'Try adjusting your search or status filter, or create a new listing.'
              }
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('all');
                  }}
                >
                  {lang === 'ar' ? 'إعادة ضبط البحث' : 'Reset filters'}
                </Button>
              }
            />
          ) : (
            <>
              {/* Mobile always renders readable card layout */}
              <div className="md:hidden">{renderCardGrid()}</div>

              {/* Tablet/Desktop renders selected table or card mode */}
              <div className="hidden md:block">
                {viewMode === 'table' ? (
                  <div className="overflow-x-auto rifad-scroll">
                    <table className="w-full text-[13px] min-w-[700px]">
                      <thead>
                        <tr className="border-b border-[#E5E0D6] text-xs text-[#6E675C]">
                          <th className="py-2.5 text-start font-medium">
                            {lang === 'ar' ? 'الإعلان' : 'Listing'}
                          </th>
                          <th className="py-2.5 text-start font-medium">
                            {lang === 'ar' ? 'الحالة' : 'Status'}
                          </th>
                          <th className="py-2.5 text-end font-medium">
                            {lang === 'ar' ? 'السعر' : 'Price'}
                          </th>
                          <th className="py-2.5 text-end font-medium">
                            {lang === 'ar' ? 'المشاهدات' : 'Views'}
                          </th>
                          <th className="py-2.5 text-end font-medium">
                            {lang === 'ar' ? 'الاستفسارات' : 'Inquiries'}
                          </th>
                          <th className="py-2.5 text-end font-medium">
                            {lang === 'ar' ? 'الإجراءات' : 'Actions'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE5]">
                        {paginated.map((item) => {
                          const meta = statusMeta(item.status);
                          return (
                            <tr key={item.id} className="hover:bg-[#FAF9F6] transition-colors">
                              <td className="py-3 pe-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <SafeImage
                                    src={item.imageUrl}
                                    alt={lang === 'ar' ? item.titleAr : item.titleEn}
                                    className="w-12 h-10 rounded-lg shrink-0 border border-[#E8E4DC]"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-medium text-[#29251F] truncate max-w-[230px]">
                                      {lang === 'ar' ? item.titleAr : item.titleEn}
                                    </p>
                                    <p className="text-[11px] text-[#6E675C] flex items-center gap-1.5">
                                      <span className="font-numeric">{item.code}</span>
                                      <span aria-hidden="true">·</span>
                                      <span>{lang === 'ar' ? item.breedAr : item.breedEn}</span>
                                      <span aria-hidden="true">·</span>
                                      <span>{lang === 'ar' ? item.cityAr : item.cityEn}</span>
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3">
                                <StatusText tone={meta.tone} label={meta.label} />
                              </td>
                              <td className="py-3 text-end tabular-nums font-medium text-[#29251F] whitespace-nowrap">
                                {formatSar(item.priceSar, lang)}
                              </td>
                              <td className="py-3 text-end tabular-nums text-[#6E675C]">
                                {formatNumber(item.views)}
                              </td>
                              <td className="py-3 text-end tabular-nums text-[#6E675C]">
                                {formatNumber(item.inquiries)}
                              </td>
                              <td className="py-3">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={() => onEdit(item)}
                                    title={lang === 'ar' ? 'تعديل الإعلان' : 'Edit listing'}
                                    aria-label={lang === 'ar' ? 'تعديل الإعلان' : 'Edit listing'}
                                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#575148] hover:bg-white hover:text-[#29251F] border border-transparent hover:border-[#DFD9CE] cursor-pointer transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                                  </button>
                                  {item.status !== 'sold' && item.status !== 'archived' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingAction({ listing: item, targetStatus: 'sold' })
                                      }
                                      title={lang === 'ar' ? 'تحديد كمباع' : 'Mark as sold'}
                                      aria-label={lang === 'ar' ? 'تحديد كمباع' : 'Mark as sold'}
                                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#575148] hover:bg-[#EFF5F1] hover:text-[#245940] border border-transparent hover:border-[#D6E6DB] cursor-pointer transition-colors"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                                    </button>
                                  )}
                                  {item.status === 'archived' ? (
                                    <button
                                      type="button"
                                      onClick={() => onChangeStatus(item.id, 'active')}
                                      title={lang === 'ar' ? 'إعادة تنشيط الإعلان' : 'Restore listing'}
                                      aria-label={lang === 'ar' ? 'إعادة تنشيط الإعلان' : 'Restore listing'}
                                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#575148] hover:bg-white hover:text-[#4E3B29] border border-transparent hover:border-[#DFD9CE] cursor-pointer transition-colors"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingAction({
                                          listing: item,
                                          targetStatus: 'archived',
                                        })
                                      }
                                      title={lang === 'ar' ? 'أرشفة الإعلان' : 'Archive listing'}
                                      aria-label={lang === 'ar' ? 'أرشفة الإعلان' : 'Archive listing'}
                                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#575148] hover:bg-[#FCF0EE] hover:text-[#8F2F28] border border-transparent hover:border-[#F0D3CE] cursor-pointer transition-colors"
                                    >
                                      <Archive className="w-3.5 h-3.5" strokeWidth={1.75} />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  renderCardGrid()
                )}
              </div>
            </>
          )}
        </div>

        <Pagination page={page} totalPages={totalPages} onChange={setPage} lang={lang} />
      </Card>

      {/* Confirmation Dialog for Destructive / Status Actions */}
      <ConfirmDialog
        open={Boolean(pendingAction)}
        lang={lang}
        danger={pendingAction?.targetStatus === 'archived'}
        title={
          pendingAction?.targetStatus === 'archived'
            ? lang === 'ar'
              ? 'أرشفة الإعلان'
              : 'Archive listing'
            : lang === 'ar'
            ? 'تحديد الإعلان كمباع'
            : 'Mark listing as sold'
        }
        description={
          pendingAction
            ? pendingAction.targetStatus === 'archived'
              ? lang === 'ar'
                ? `هل تريد أرشفة الإعلان "${pendingAction.listing.titleAr}" (${pendingAction.listing.code})؟ لن يظهر للمشترين حتى تعيد تنشيطه.`
                : `Archive "${pendingAction.listing.titleEn}" (${pendingAction.listing.code})? It will be hidden from buyers until restored.`
              : lang === 'ar'
              ? `تأكيد تسجيل الإعلان "${pendingAction.listing.titleAr}" (${pendingAction.listing.code}) كمباع؟`
              : `Confirm marking "${pendingAction.listing.titleEn}" (${pendingAction.listing.code}) as sold?`
            : ''
        }
        confirmLabel={
          pendingAction?.targetStatus === 'archived'
            ? lang === 'ar'
              ? 'تأكيد الأرشفة'
              : 'Archive'
            : lang === 'ar'
            ? 'تأكيد البيع'
            : 'Mark as sold'
        }
        onClose={() => setPendingAction(null)}
        onConfirm={() => {
          if (pendingAction) {
            onChangeStatus(pendingAction.listing.id, pendingAction.targetStatus);
          }
        }}
      />
    </div>
  );
}
