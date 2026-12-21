import { useMemo, useState } from 'react';
import { Heart, Trash2 } from 'lucide-react';
import type { Language, LivestockListing } from '../types/account';
import { AccountListingCard } from '../adapters/AccountListingCard';
import {
  Button,
  Card,
  EmptyState,
  SearchInput,
  SegmentedTabs,
} from '../ui/Primitives';

interface FavoritesPageProps {
  lang: Language;
  favorites: LivestockListing[];
  onRemove: (id: string) => void;
  onMessageSeller: (item: LivestockListing) => void;
}

type CatFilter = 'all' | 'Sheep' | 'Camels' | 'Goats';

export function FavoritesPage({
  lang,
  favorites,
  onRemove,
  onMessageSeller,
}: FavoritesPageProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CatFilter>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return favorites.filter((item) => {
      if (category !== 'all' && item.categoryEn !== category) return false;
      if (!q) return true;
      return (
        item.titleAr.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.cityAr.toLowerCase().includes(q) ||
        item.cityEn.toLowerCase().includes(q) ||
        item.breedAr.toLowerCase().includes(q) ||
        item.breedEn.toLowerCase().includes(q)
      );
    });
  }, [favorites, search, category]);

  return (
    <Card>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <SegmentedTabs<CatFilter>
          value={category}
          onChange={setCategory}
          options={[
            { id: 'all', label: lang === 'ar' ? 'الكل' : 'All', count: favorites.length },
            { id: 'Sheep', label: lang === 'ar' ? 'الأغنام' : 'Sheep' },
            { id: 'Camels', label: lang === 'ar' ? 'الإبل' : 'Camels' },
            { id: 'Goats', label: lang === 'ar' ? 'الماعز' : 'Goats' },
          ]}
        />
        <SearchInput
          lang={lang}
          value={search}
          onChange={setSearch}
          placeholder={
            lang === 'ar' ? 'ابحث في المفضلة...' : 'Search saved listings...'
          }
          className="sm:w-64"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Heart className="w-5 h-5" strokeWidth={1.75} />}
          title={
            favorites.length === 0
              ? lang === 'ar'
                ? 'قائمة المفضلة فارغة'
                : 'No saved listings yet'
              : lang === 'ar'
              ? 'لا توجد نتائج مطابقة'
              : 'No matching saved listings'
          }
          description={
            favorites.length === 0
              ? lang === 'ar'
                ? 'احفظ الإعلانات التي تهمك لتسهيل مقارنتها والعودة إليها سريعاً.'
                : 'Save listings you are interested in to compare and revisit them quickly.'
              : lang === 'ar'
              ? 'جرّب تغيير الفئة أو مسح عبارة البحث.'
              : 'Try selecting another category or clearing your search.'
          }
          action={
            favorites.length > 0 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setCategory('all');
                }}
              >
                {lang === 'ar' ? 'إعادة ضبط' : 'Reset filters'}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Uses temporary AccountListingCard adapter — replace with production card during integration */}
          {filtered.map((item) => (
            <AccountListingCard
              key={item.id}
              listing={item}
              lang={lang}
              variant="grid"
              showSellerName
              topAction={
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  title={lang === 'ar' ? 'إزالة من المفضلة' : 'Remove from favorites'}
                  aria-label={lang === 'ar' ? 'إزالة من المفضلة' : 'Remove from favorites'}
                  className="w-8 h-8 rounded-full bg-white/95 hover:bg-white text-[#8F2F28] border border-[#E2DDD3] flex items-center justify-center shadow-xs cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              }
              footerAction={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onMessageSeller(item)}
                >
                  {lang === 'ar' ? 'مراسلة' : 'Message'}
                </Button>
              }
            />
          ))}
        </div>
      )}
    </Card>
  );
}
