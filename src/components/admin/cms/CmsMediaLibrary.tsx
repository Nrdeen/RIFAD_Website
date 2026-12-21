import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Archive, ImageIcon, RefreshCw, RotateCcw, Search, Trash2, Upload } from 'lucide-react';
import { BUILTIN_ASSETS, listBuiltinAssets, mediaIdFromRef, type BuiltinAsset } from '../../../lib/cms/assets';
import {
  cmsApi,
  CmsApiError,
  generateWebpVariants,
  uploadWithVariants,
  type AdminMedia,
} from '../../../lib/cms/client';
import { Modal } from '../../Modal';
import {
  CmsButton,
  CmsCard,
  ConfirmDialog,
  EmptyState,
  FieldShell,
  INPUT_CLASS,
  InlineAlert,
  LoadingBlock,
  StatusBadge,
  formatBytes,
  formatRiyadh,
  useAdminT,
  type AdminLabel,
} from './adminCmsUi';

export const MEDIA_FOLDERS = ['banners', 'logos', 'icons', 'pages', 'categories', 'seo', 'general'] as const;
export type MediaFolder = (typeof MEDIA_FOLDERS)[number];

export const MEDIA_FOLDER_LABELS: Record<MediaFolder, AdminLabel> = {
  banners: { ar: 'البانرات', en: 'Banners' },
  logos: { ar: 'الشعارات', en: 'Logos' },
  icons: { ar: 'الأيقونات', en: 'Icons' },
  pages: { ar: 'الصفحات', en: 'Pages' },
  categories: { ar: 'الفئات والسلالات', en: 'Categories' },
  seo: { ar: 'مشاركة ومحركات البحث', en: 'SEO & sharing' },
  general: { ar: 'عام', en: 'General' },
};

export interface ImageRecommendation {
  width: number;
  height: number;
  note?: AdminLabel;
}

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/* ------------------------------------------------------------ Media index */

interface MediaIndexValue {
  items: Record<string, AdminMedia>;
  loading: boolean;
  error: string;
  maxFileBytes: number;
  refresh: () => Promise<void>;
  upsert: (media: AdminMedia) => void;
  remove: (id: string) => void;
}

const MediaIndexContext = createContext<MediaIndexValue>({
  items: {},
  loading: false,
  error: '',
  maxFileBytes: 5 * 1024 * 1024,
  refresh: async () => {},
  upsert: () => {},
  remove: () => {},
});

export function CmsMediaIndexProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Record<string, AdminMedia>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [maxFileBytes, setMaxFileBytes] = useState(5 * 1024 * 1024);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await cmsApi.media({ status: 'all', limit: 200 });
      setItems(Object.fromEntries(res.items.map((m) => [m.id, m])));
      setMaxFileBytes(res.limits.maxFileBytes);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل مكتبة الوسائط');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<MediaIndexValue>(
    () => ({
      items,
      loading,
      error,
      maxFileBytes,
      refresh,
      upsert: (media) => setItems((prev) => ({ ...prev, [media.id]: media })),
      remove: (id) =>
        setItems((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        }),
    }),
    [items, loading, error, maxFileBytes, refresh]
  );

  return <MediaIndexContext.Provider value={value}>{children}</MediaIndexContext.Provider>;
}

export function useCmsMediaIndex() {
  return useContext(MediaIndexContext);
}

/** Preview data for an image reference ('' / asset:key / media:id). */
export function useImageRefInfo(ref: string): {
  src: string | null;
  width: number;
  height: number;
  label: string;
  kind: 'none' | 'builtin' | 'media' | 'missing';
  archived?: boolean;
} {
  const { items } = useCmsMediaIndex();
  const { isEn } = useAdminT();
  if (!ref) return { src: null, width: 0, height: 0, label: '', kind: 'none' };
  if (ref.startsWith('asset:')) {
    const asset = BUILTIN_ASSETS[ref.slice(6)];
    if (!asset) return { src: null, width: 0, height: 0, label: ref, kind: 'missing' };
    return { src: asset.src, width: asset.width, height: asset.height, label: isEn ? asset.labelEn : asset.labelAr, kind: 'builtin' };
  }
  const id = mediaIdFromRef(ref);
  const media = id ? items[id] : undefined;
  if (!media) return { src: null, width: 0, height: 0, label: ref, kind: 'missing' };
  return {
    src: media.variants.find((v) => v.width === 480)?.url || media.url,
    width: media.width,
    height: media.height,
    label: media.title || media.originalName,
    kind: 'media',
    archived: media.status === 'archived',
  };
}

export function MediaThumb({ refValue, className = 'h-16 w-24' }: { refValue: string; className?: string }) {
  const info = useImageRefInfo(refValue);
  const { t } = useAdminT();
  if (!info.src) {
    return (
      <span
        className={`${className} inline-flex items-center justify-center rounded-md border border-dashed border-[#C9D2CC] bg-[#F7F8F6] text-[10.5px] text-[#64716B] text-center px-1`}
      >
        {info.kind === 'none' ? t('الافتراضي', 'Default') : t('غير متوفرة', 'Missing')}
      </span>
    );
  }
  return (
    <img
      src={info.src}
      alt=""
      className={`${className} rounded-md border border-[#E3E8E4] bg-[#F7F8F6] object-cover`}
      loading="lazy"
    />
  );
}

/* ------------------------------------------------------------ Upload panel */

async function readImageSize(file: File): Promise<{ width: number; height: number } | null> {
  if (typeof createImageBitmap !== 'function') return null;
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close?.();
    return size;
  } catch {
    return null;
  }
}

export function MediaUploadPanel({
  folder,
  recommend,
  onUploaded,
}: {
  folder: MediaFolder;
  recommend?: ImageRecommendation;
  onUploaded: (media: AdminMedia, duplicate: boolean) => void;
}) {
  const { t, l } = useAdminT();
  const { maxFileBytes, upsert } = useCmsMediaIndex();
  const ids = { altAr: useId(), altEn: useId(), title: useId(), folder: useId() };
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [altAr, setAltAr] = useState('');
  const [altEn, setAltEn] = useState('');
  const [title, setTitle] = useState('');
  const [targetFolder, setTargetFolder] = useState<MediaFolder>(folder);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const pick = async (next: File | null) => {
    setError('');
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setSize(null);
    setFile(null);
    if (!next) return;
    if (!ACCEPTED_TYPES.includes(next.type)) {
      setError(t('الصيغ المسموحة: JPG أو PNG أو WebP فقط', 'Allowed formats: JPG, PNG or WebP only'));
      return;
    }
    if (next.size > maxFileBytes) {
      setError(t(`حجم الملف يتجاوز الحد (${formatBytes(maxFileBytes)})`, `File exceeds the limit (${formatBytes(maxFileBytes)})`));
      return;
    }
    setFile(next);
    setTitle((prev) => prev || next.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 80));
    setPreviewUrl(URL.createObjectURL(next));
    setSize(await readImageSize(next));
  };

  const tooSmall = Boolean(recommend && size && (size.width < recommend.width * 0.75 || size.height < recommend.height * 0.75));
  const ratioOff = Boolean(
    recommend && size && Math.abs(size.width / size.height - recommend.width / recommend.height) > 0.25
  );

  const upload = async () => {
    if (!file) return;
    if (!altAr.trim()) {
      setError(t('النص البديل بالعربية مطلوب لإتاحة الصورة لقارئات الشاشة', 'Arabic alt text is required for accessibility'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await uploadWithVariants(file, {
        folder: targetFolder,
        altAr: altAr.trim(),
        altEn: altEn.trim() || undefined,
        title: title.trim() || undefined,
      });
      upsert(res.media);
      onUploaded(res.media, res.duplicate);
      setFile(null);
      setPreviewUrl('');
      setAltAr('');
      setAltEn('');
      setTitle('');
      if (inputRef.current) inputRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : t('تعذر رفع الصورة', 'Upload failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {recommend && (
        <InlineAlert tone="info">
          {t(
            `المقاس الموصى به: ${recommend.width}×${recommend.height} بكسل`,
            `Recommended size: ${recommend.width}×${recommend.height}px`
          )}
          {recommend.note ? ` — ${l(recommend.note)}` : ''}
        </InlineAlert>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(',')}
          onChange={(e) => void pick(e.target.files?.[0] || null)}
          className="text-[12.5px] file:me-3 file:rounded-md file:border file:border-[#E3E8E4] file:bg-white file:px-3 file:py-1.5 file:text-[12.5px] file:font-semibold"
          aria-label={t('اختر صورة للرفع', 'Choose an image to upload')}
        />
        <span className="text-[11.5px] text-[#64716B]">
          {t(`حتى ${formatBytes(maxFileBytes)} · JPG / PNG / WebP`, `Up to ${formatBytes(maxFileBytes)} · JPG / PNG / WebP`)}
        </span>
      </div>
      {previewUrl && (
        <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
          <img src={previewUrl} alt="" className="h-28 w-full rounded-lg border border-[#E3E8E4] object-cover" />
          <div className="space-y-2">
            {size && (
              <p className="text-[12px] text-[#64716B] tabular-nums">
                {size.width}×{size.height} · {formatBytes(file?.size || 0)}
              </p>
            )}
            {tooSmall && (
              <InlineAlert tone="warning">
                {t('الصورة أصغر من المقاس الموصى به وقد تظهر غير واضحة على الشاشات الكبيرة.', 'The image is smaller than recommended and may look soft on large screens.')}
              </InlineAlert>
            )}
            {ratioOff && (
              <InlineAlert tone="warning">
                {t('نسبة أبعاد الصورة تختلف عن المقترحة؛ استخدم نقطة التركيز لضبط القص.', 'The aspect ratio differs from the recommendation; use the focal point to control cropping.')}
              </InlineAlert>
            )}
          </div>
        </div>
      )}
      {file && (
        <div className="grid gap-3 sm:grid-cols-2">
          <FieldShell label={t('النص البديل (عربي)', 'Alt text (Arabic)')} htmlFor={ids.altAr} required>
            <input id={ids.altAr} className={INPUT_CLASS} value={altAr} maxLength={200} onChange={(e) => setAltAr(e.target.value)} />
          </FieldShell>
          <FieldShell label={t('النص البديل (إنجليزي)', 'Alt text (English)')} htmlFor={ids.altEn}>
            <input id={ids.altEn} className={INPUT_CLASS} dir="ltr" value={altEn} maxLength={200} onChange={(e) => setAltEn(e.target.value)} />
          </FieldShell>
          <FieldShell label={t('اسم داخلي للصورة', 'Internal title')} htmlFor={ids.title}>
            <input id={ids.title} className={INPUT_CLASS} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          </FieldShell>
          <FieldShell label={t('المجلد', 'Folder')} htmlFor={ids.folder}>
            <select id={ids.folder} className={INPUT_CLASS} value={targetFolder} onChange={(e) => setTargetFolder(e.target.value as MediaFolder)}>
              {MEDIA_FOLDERS.map((f) => (
                <option key={f} value={f}>
                  {l(MEDIA_FOLDER_LABELS[f])}
                </option>
              ))}
            </select>
          </FieldShell>
        </div>
      )}
      {error && <InlineAlert tone="error">{error}</InlineAlert>}
      {file && (
        <div className="flex justify-end">
          <CmsButton variant="primary" icon={<Upload size={14} aria-hidden="true" />} busy={busy} onClick={() => void upload()}>
            {t('رفع وإضافة إلى المكتبة', 'Upload to library')}
          </CmsButton>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ Picker */

export function MediaPickerDialog({
  open,
  onClose,
  onPick,
  folder = 'general',
  recommend,
  builtinGroups,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (ref: string) => void;
  folder?: MediaFolder;
  recommend?: ImageRecommendation;
  builtinGroups?: Array<BuiltinAsset['group']>;
}) {
  const { t, l, isEn } = useAdminT();
  const { items, loading, refresh } = useCmsMediaIndex();
  const [tab, setTab] = useState<'library' | 'builtin' | 'upload'>('library');
  const [query, setQuery] = useState('');
  const [folderFilter, setFolderFilter] = useState<'' | MediaFolder>('');

  useEffect(() => {
    if (open) {
      setTab('library');
      setQuery('');
      setFolderFilter('');
    }
  }, [open]);

  const library = Object.values(items)
    .filter((m) => m.status === 'active')
    .filter((m) => !folderFilter || m.folder === folderFilter)
    .filter((m) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return [m.title, m.originalName, m.alt.ar, m.alt.en].some((v) => (v || '').toLowerCase().includes(q));
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const builtin = (builtinGroups?.length ? builtinGroups : (['hero', 'banner', 'logo', 'icon', 'menu', 'category'] as const)).flatMap(
    (g) => listBuiltinAssets(g)
  );

  const tabs: Array<{ id: typeof tab; label: string }> = [
    { id: 'library', label: t('مكتبة الوسائط', 'Media library') },
    { id: 'builtin', label: t('الأصول المعتمدة', 'Approved assets') },
    { id: 'upload', label: t('رفع صورة جديدة', 'Upload new') },
  ];

  return (
    <Modal open={open} onClose={onClose} title={t('اختيار صورة', 'Choose image')} size="xl">
      <div className="space-y-4">
        <div role="tablist" className="flex flex-wrap gap-1 rounded-lg bg-[#F7F8F6] p-1">
          {tabs.map((tb) => (
            <button
              key={tb.id}
              type="button"
              role="tab"
              aria-selected={tab === tb.id}
              onClick={() => setTab(tb.id)}
              className={`h-8 rounded-md px-3 text-[12.5px] font-semibold cursor-pointer ${
                tab === tb.id ? 'bg-white text-[#103D35] shadow-sm' : 'text-[#64716B] hover:text-[#192B26]'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>

        {tab === 'library' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search size={14} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-[#64716B]" aria-hidden="true" />
                <input
                  className={`${INPUT_CLASS} ps-8`}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('ابحث بالاسم أو النص البديل', 'Search by name or alt text')}
                  aria-label={t('بحث في الوسائط', 'Search media')}
                />
              </div>
              <select
                className={`${INPUT_CLASS} w-auto`}
                value={folderFilter}
                onChange={(e) => setFolderFilter(e.target.value as '' | MediaFolder)}
                aria-label={t('المجلد', 'Folder')}
              >
                <option value="">{t('كل المجلدات', 'All folders')}</option>
                {MEDIA_FOLDERS.map((f) => (
                  <option key={f} value={f}>
                    {l(MEDIA_FOLDER_LABELS[f])}
                  </option>
                ))}
              </select>
              <CmsButton size="sm" icon={<RefreshCw size={13} aria-hidden="true" />} onClick={() => void refresh()}>
                {t('تحديث', 'Refresh')}
              </CmsButton>
            </div>
            {loading ? (
              <LoadingBlock label={t('جارٍ تحميل الوسائط…', 'Loading media…')} />
            ) : library.length === 0 ? (
              <EmptyState
                title={t('لا توجد صور مطابقة', 'No matching images')}
                text={t('ارفع صورة جديدة أو اختر من الأصول المعتمدة.', 'Upload a new image or choose an approved asset.')}
                action={<CmsButton onClick={() => setTab('upload')}>{t('رفع صورة', 'Upload image')}</CmsButton>}
              />
            ) : (
              <ul className="grid max-h-[52vh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3 lg:grid-cols-4">
                {library.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onPick(`media:${m.id}`);
                        onClose();
                      }}
                      className="group w-full cursor-pointer overflow-hidden rounded-lg border border-[#E3E8E4] bg-white text-start hover:border-[#176B53] focus-visible:outline-2 focus-visible:outline-[#C4A16B]"
                    >
                      <img
                        src={m.variants.find((v) => v.width === 480)?.url || m.url}
                        alt={isEn ? m.alt.en || m.alt.ar : m.alt.ar}
                        className="h-28 w-full bg-[#F7F8F6] object-cover"
                        loading="lazy"
                      />
                      <span className="block truncate px-2 pt-1.5 text-[12px] font-semibold text-[#192B26]">
                        {m.title || m.originalName}
                      </span>
                      <span className="block px-2 pb-2 text-[11px] tabular-nums text-[#64716B]">
                        {m.width}×{m.height} · {formatBytes(m.bytes)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === 'builtin' && (
          <ul className="grid max-h-[56vh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3 lg:grid-cols-4">
            {builtin.map((asset) => (
              <li key={asset.key}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(`asset:${asset.key}`);
                    onClose();
                  }}
                  className="w-full cursor-pointer overflow-hidden rounded-lg border border-[#E3E8E4] bg-white text-start hover:border-[#176B53] focus-visible:outline-2 focus-visible:outline-[#C4A16B]"
                >
                  <img src={asset.src} alt="" className="h-28 w-full bg-[#F7F8F6] object-contain" loading="lazy" />
                  <span className="block truncate px-2 pt-1.5 text-[12px] font-semibold text-[#192B26]">
                    {isEn ? asset.labelEn : asset.labelAr}
                  </span>
                  <span className="block px-2 pb-2 text-[11px] tabular-nums text-[#64716B]">
                    {asset.width}×{asset.height} · {t('أصل معتمد', 'Approved asset')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {tab === 'upload' && (
          <MediaUploadPanel
            folder={folder}
            recommend={recommend}
            onUploaded={(media) => {
              onPick(`media:${media.id}`);
              onClose();
            }}
          />
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------ Library page */

const PAGE_SIZE = 48;

export function CmsMediaLibraryPage({
  canManage,
  onNotify,
}: {
  canManage: boolean;
  onNotify?: (message: string) => void;
}) {
  const { t, l, isEn } = useAdminT();
  const index = useCmsMediaIndex();
  const [items, setItems] = useState<AdminMedia[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<{ count: number; totalBytes: number } | null>(null);
  const [limits, setLimits] = useState<{ maxItems: number; maxTotalBytes: number } | null>(null);
  const [offset, setOffset] = useState(0);
  const [folder, setFolder] = useState<'' | MediaFolder>('');
  const [status, setStatus] = useState<'active' | 'archived' | 'all'>('active');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => window.clearTimeout(id);
  }, [query]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await cmsApi.media({ folder: folder || undefined, status, q: debouncedQuery || undefined, limit: PAGE_SIZE, offset });
      setItems(res.items);
      setTotal(res.total);
      setStats(res.stats);
      setLimits({ maxItems: res.limits.maxItems, maxTotalBytes: res.limits.maxTotalBytes });
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('تعذر تحميل الوسائط', 'Failed to load media'));
    } finally {
      setLoading(false);
    }
  }, [folder, status, debouncedQuery, offset, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setOffset(0);
  }, [folder, status, debouncedQuery]);

  const selected = items.find((m) => m.id === selectedId) || null;

  const applyUpdate = (media: AdminMedia) => {
    setItems((prev) => prev.map((m) => (m.id === media.id ? media : m)));
    index.upsert(media);
  };

  return (
    <div className="space-y-4">
      <CmsCard
        title={t('مكتبة الوسائط', 'Media library')}
        description={t(
          'كل صور البانرات والشعارات والأيقونات والصفحات. تُفحص الملفات تلقائياً (النوع الحقيقي والأبعاد والحجم) وتُنشأ نسخ WebP متجاوبة عند الرفع.',
          'All banner, logo, icon and page images. Files are verified (real type, dimensions, size) and responsive WebP variants are generated on upload.'
        )}
        actions={
          canManage && (
            <CmsButton variant="primary" icon={<Upload size={14} aria-hidden="true" />} onClick={() => setShowUpload((v) => !v)}>
              {showUpload ? t('إخفاء الرفع', 'Hide upload') : t('رفع صورة', 'Upload image')}
            </CmsButton>
          )
        }
      >
        <div className="space-y-4">
          {stats && limits && (
            <p className="text-[12px] text-[#64716B] tabular-nums">
              {t(
                `${stats.count} صورة من أصل ${limits.maxItems} · المساحة المستخدمة ${formatBytes(stats.totalBytes)} من ${formatBytes(limits.maxTotalBytes)}`,
                `${stats.count} of ${limits.maxItems} images · ${formatBytes(stats.totalBytes)} of ${formatBytes(limits.maxTotalBytes)} used`
              )}
            </p>
          )}
          {showUpload && canManage && (
            <div className="rounded-lg border border-[#E3E8E4] bg-[#F7F8F6] p-4">
              <MediaUploadPanel
                folder={folder || 'general'}
                onUploaded={(media, duplicate) => {
                  onNotify?.(
                    duplicate
                      ? t('الصورة موجودة مسبقاً في المكتبة؛ تم اختيار النسخة الحالية.', 'This image already exists in the library.')
                      : t('تم رفع الصورة وإضافتها للمكتبة', 'Image uploaded to the library')
                  );
                  setSelectedId(media.id);
                  void load();
                }}
              />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search size={14} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-[#64716B]" aria-hidden="true" />
              <input
                className={`${INPUT_CLASS} ps-8`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('ابحث بالاسم أو النص البديل', 'Search by name or alt text')}
                aria-label={t('بحث في الوسائط', 'Search media')}
              />
            </div>
            <select
              className={`${INPUT_CLASS} w-auto`}
              value={folder}
              onChange={(e) => setFolder(e.target.value as '' | MediaFolder)}
              aria-label={t('المجلد', 'Folder')}
            >
              <option value="">{t('كل المجلدات', 'All folders')}</option>
              {MEDIA_FOLDERS.map((f) => (
                <option key={f} value={f}>
                  {l(MEDIA_FOLDER_LABELS[f])}
                </option>
              ))}
            </select>
            <select
              className={`${INPUT_CLASS} w-auto`}
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
              aria-label={t('الحالة', 'Status')}
            >
              <option value="active">{t('النشطة', 'Active')}</option>
              <option value="archived">{t('المؤرشفة', 'Archived')}</option>
              <option value="all">{t('الكل', 'All')}</option>
            </select>
          </div>
          {error && <InlineAlert tone="error">{error}</InlineAlert>}
          {loading ? (
            <LoadingBlock label={t('جارٍ تحميل الوسائط…', 'Loading media…')} />
          ) : items.length === 0 ? (
            <EmptyState
              title={t('لا توجد صور بعد', 'No images yet')}
              text={t('ارفع أول صورة لاستخدامها في البانرات والصفحات.', 'Upload your first image to use it in banners and pages.')}
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 content-start">
                {items.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(m.id)}
                      aria-pressed={selectedId === m.id}
                      className={`w-full cursor-pointer overflow-hidden rounded-lg border bg-white text-start focus-visible:outline-2 focus-visible:outline-[#C4A16B] ${
                        selectedId === m.id ? 'border-[#176B53] ring-2 ring-[#176B53]/20' : 'border-[#E3E8E4] hover:border-[#176B53]/60'
                      }`}
                    >
                      <img
                        src={m.variants.find((v) => v.width === 480)?.url || m.url}
                        alt={isEn ? m.alt.en || m.alt.ar : m.alt.ar}
                        className={`h-28 w-full bg-[#F7F8F6] object-cover ${m.status === 'archived' ? 'opacity-50' : ''}`}
                        loading="lazy"
                      />
                      <span className="flex items-center justify-between gap-1 px-2 pt-1.5">
                        <span className="truncate text-[12px] font-semibold text-[#192B26]">{m.title || m.originalName}</span>
                        {m.usage.length > 0 && <StatusBadge tone="published">{t('مستخدمة', 'In use')}</StatusBadge>}
                      </span>
                      <span className="block px-2 pb-2 text-[11px] tabular-nums text-[#64716B]">
                        {m.width}×{m.height} · {formatBytes(m.bytes)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <div>
                {selected ? (
                  <MediaDetails
                    key={selected.id}
                    media={selected}
                    canManage={canManage}
                    onUpdated={applyUpdate}
                    onDeleted={(id) => {
                      setItems((prev) => prev.filter((m) => m.id !== id));
                      index.remove(id);
                      setSelectedId(null);
                      onNotify?.(t('تم حذف الصورة نهائياً', 'Image deleted permanently'));
                    }}
                    onNotify={onNotify}
                  />
                ) : (
                  <EmptyState title={t('اختر صورة لعرض تفاصيلها', 'Select an image to see details')} />
                )}
              </div>
            </div>
          )}
          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between gap-2 text-[12px] text-[#64716B]">
              <span className="tabular-nums">
                {offset + 1}–{Math.min(offset + PAGE_SIZE, total)} / {total}
              </span>
              <div className="flex gap-2">
                <CmsButton size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>
                  {t('السابق', 'Previous')}
                </CmsButton>
                <CmsButton size="sm" disabled={offset + PAGE_SIZE >= total} onClick={() => setOffset(offset + PAGE_SIZE)}>
                  {t('التالي', 'Next')}
                </CmsButton>
              </div>
            </div>
          )}
        </div>
      </CmsCard>
    </div>
  );
}

function MediaDetails({
  media,
  canManage,
  onUpdated,
  onDeleted,
  onNotify,
}: {
  media: AdminMedia;
  canManage: boolean;
  onUpdated: (media: AdminMedia) => void;
  onDeleted: (id: string) => void;
  onNotify?: (message: string) => void;
}) {
  const { t, l, isEn } = useAdminT();
  const [altAr, setAltAr] = useState(media.alt.ar);
  const [altEn, setAltEn] = useState(media.alt.en);
  const [title, setTitle] = useState(media.title);
  const [folder, setFolder] = useState(media.folder as MediaFolder);
  const [busy, setBusy] = useState<'' | 'save' | 'replace' | 'archive' | 'delete'>('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const ids = { altAr: useId(), altEn: useId(), title: useId(), folder: useId() };
  const replaceRef = useRef<HTMLInputElement | null>(null);
  const dirty = altAr !== media.alt.ar || altEn !== media.alt.en || title !== media.title || folder !== media.folder;

  const run = async (kind: typeof busy, fn: () => Promise<void>) => {
    setBusy(kind);
    setError('');
    try {
      await fn();
    } catch (err) {
      if (err instanceof CmsApiError && err.code === 'cms_media_in_use') {
        setError(t('لا يمكن حذف صورة مستخدمة في محتوى منشور أو مسودة. أزلها من تلك المواضع أولاً أو أرشفها.', 'This image is used by published or draft content. Remove it from those places first, or archive it.'));
      } else {
        setError(err instanceof Error ? err.message : t('تعذر تنفيذ العملية', 'Operation failed'));
      }
    } finally {
      setBusy('');
    }
  };

  const replace = (file: File | null) => {
    if (!file) return;
    void run('replace', async () => {
      let next = (await cmsApi.replaceMedia(media.id, file, file.name)).media;
      try {
        for (const v of await generateWebpVariants(file, [480, 768, 1280, 1920])) {
          next = (await cmsApi.uploadVariant(next.id, v.blob, v.width)).media;
        }
      } catch {
        // Variants are optional optimisations.
      }
      onUpdated(next);
      onNotify?.(t('تم استبدال الصورة في كل المواضع التي تستخدمها', 'Image replaced everywhere it is used'));
    });
    if (replaceRef.current) replaceRef.current.value = '';
  };

  return (
    <CmsCard title={media.title || media.originalName} className="lg:sticky lg:top-4">
      <div className="space-y-3">
        <img src={media.url} alt={isEn ? media.alt.en || media.alt.ar : media.alt.ar} className="max-h-48 w-full rounded-lg border border-[#E3E8E4] bg-[#F7F8F6] object-contain" />
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
          <dt className="text-[#64716B]">{t('الأبعاد', 'Dimensions')}</dt>
          <dd className="tabular-nums">{media.width}×{media.height}</dd>
          <dt className="text-[#64716B]">{t('الحجم', 'Size')}</dt>
          <dd className="tabular-nums">{formatBytes(media.bytes)}</dd>
          <dt className="text-[#64716B]">{t('النوع', 'Type')}</dt>
          <dd>{media.mime}</dd>
          <dt className="text-[#64716B]">{t('نسخ متجاوبة', 'Variants')}</dt>
          <dd className="tabular-nums">{media.variantCount}</dd>
          <dt className="text-[#64716B]">{t('أضيفت', 'Added')}</dt>
          <dd>{formatRiyadh(media.createdAt, isEn)}</dd>
          <dt className="text-[#64716B]">{t('بواسطة', 'By')}</dt>
          <dd>{media.createdBy?.name || '—'}</dd>
          <dt className="text-[#64716B]">{t('الحالة', 'Status')}</dt>
          <dd>
            <StatusBadge tone={media.status === 'archived' ? 'archived' : 'published'}>
              {media.status === 'archived' ? t('مؤرشفة', 'Archived') : t('نشطة', 'Active')}
            </StatusBadge>
          </dd>
        </dl>
        <div>
          <p className="text-[12px] font-semibold text-[#192B26]">{t('أماكن الاستخدام', 'Used in')}</p>
          {media.usage.length === 0 ? (
            <p className="text-[12px] text-[#64716B]">{t('غير مستخدمة حالياً', 'Not used yet')}</p>
          ) : (
            <ul className="mt-1 space-y-0.5 text-[12px] text-[#192B26]">
              {media.usage.map((u, i) => (
                <li key={`${u.docKey}-${u.where}-${i}`}>• {u.label}</li>
              ))}
            </ul>
          )}
        </div>
        {canManage && (
          <>
            <FieldShell label={t('النص البديل (عربي)', 'Alt text (Arabic)')} htmlFor={ids.altAr}>
              <input id={ids.altAr} className={INPUT_CLASS} value={altAr} maxLength={200} onChange={(e) => setAltAr(e.target.value)} />
            </FieldShell>
            <FieldShell label={t('النص البديل (إنجليزي)', 'Alt text (English)')} htmlFor={ids.altEn}>
              <input id={ids.altEn} className={INPUT_CLASS} dir="ltr" value={altEn} maxLength={200} onChange={(e) => setAltEn(e.target.value)} />
            </FieldShell>
            <FieldShell label={t('اسم داخلي', 'Internal title')} htmlFor={ids.title}>
              <input id={ids.title} className={INPUT_CLASS} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
            </FieldShell>
            <FieldShell label={t('المجلد', 'Folder')} htmlFor={ids.folder}>
              <select id={ids.folder} className={INPUT_CLASS} value={folder} onChange={(e) => setFolder(e.target.value as MediaFolder)}>
                {MEDIA_FOLDERS.map((f) => (
                  <option key={f} value={f}>
                    {l(MEDIA_FOLDER_LABELS[f])}
                  </option>
                ))}
              </select>
            </FieldShell>
            {error && <InlineAlert tone="error">{error}</InlineAlert>}
            <div className="flex flex-wrap gap-2">
              <CmsButton
                variant="primary"
                size="sm"
                disabled={!dirty}
                busy={busy === 'save'}
                onClick={() =>
                  void run('save', async () => {
                    onUpdated((await cmsApi.updateMedia(media.id, { altAr, altEn, title, folder })).media);
                    onNotify?.(t('تم حفظ بيانات الصورة', 'Image details saved'));
                  })
                }
              >
                {t('حفظ البيانات', 'Save details')}
              </CmsButton>
              <CmsButton size="sm" icon={<Upload size={13} aria-hidden="true" />} busy={busy === 'replace'} onClick={() => replaceRef.current?.click()}>
                {t('استبدال الملف', 'Replace file')}
              </CmsButton>
              <input
                ref={replaceRef}
                type="file"
                accept={ACCEPTED_TYPES.join(',')}
                className="hidden"
                onChange={(e) => replace(e.target.files?.[0] || null)}
              />
              {media.status === 'active' ? (
                <CmsButton
                  size="sm"
                  icon={<Archive size={13} aria-hidden="true" />}
                  busy={busy === 'archive'}
                  onClick={() =>
                    void run('archive', async () => {
                      onUpdated((await cmsApi.archiveMedia(media.id)).media);
                      onNotify?.(t('تمت أرشفة الصورة', 'Image archived'));
                    })
                  }
                >
                  {t('أرشفة', 'Archive')}
                </CmsButton>
              ) : (
                <CmsButton
                  size="sm"
                  icon={<RotateCcw size={13} aria-hidden="true" />}
                  busy={busy === 'archive'}
                  onClick={() =>
                    void run('archive', async () => {
                      onUpdated((await cmsApi.restoreMedia(media.id)).media);
                      onNotify?.(t('تمت استعادة الصورة', 'Image restored'));
                    })
                  }
                >
                  {t('استعادة', 'Restore')}
                </CmsButton>
              )}
              <CmsButton size="sm" variant="danger" icon={<Trash2 size={13} aria-hidden="true" />} onClick={() => setConfirmDelete(true)}>
                {t('حذف نهائي', 'Delete')}
              </CmsButton>
            </div>
          </>
        )}
        {!canManage && (
          <InlineAlert tone="info">
            <span className="inline-flex items-center gap-1">
              <ImageIcon size={13} aria-hidden="true" />
              {t('العرض فقط — إدارة الوسائط تتطلب صلاحية الوسائط.', 'View only — managing media requires the media permission.')}
            </span>
          </InlineAlert>
        )}
      </div>
      <ConfirmDialog
        open={confirmDelete}
        title={t('حذف الصورة نهائياً؟', 'Delete image permanently?')}
        message={t(
          'سيُحذف الملف وكل نسخه. لا يمكن حذف صورة مستخدمة في محتوى منشور أو مسودة أو سجل إصدارات حديث.',
          'The file and all variants will be removed. Images used by published content, drafts or recent revisions cannot be deleted.'
        )}
        confirmLabel={t('حذف نهائي', 'Delete permanently')}
        tone="danger"
        busy={busy === 'delete'}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() =>
          void run('delete', async () => {
            await cmsApi.deleteMedia(media.id);
            onDeleted(media.id);
          }).then(() => setConfirmDelete(false))
        }
      />
    </CmsCard>
  );
}
