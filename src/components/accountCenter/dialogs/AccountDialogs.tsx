import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
const ASSET_PATHS = { najdi: '', naimi: '', camel: '', aradi: '', harri: '' };
import type { Language, LivestockListing } from '../types/account';
import { Button, Dialog, Field, InlineNotice, Input, Select, Textarea } from '../ui/Primitives';

interface ListingFormDialogProps {
  open: boolean;
  lang: Language;
  editingListing: LivestockListing | null;
  onClose: () => void;
  onSave: (data: Omit<LivestockListing, 'id' | 'code' | 'views' | 'inquiries' | 'favorites' | 'listedAt'>) => void;
}

export function ListingFormDialog({
  open,
  lang,
  editingListing,
  onClose,
  onSave,
}: ListingFormDialogProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'sheep' | 'camels' | 'goats'>('sheep');
  const [breed, setBreed] = useState('');
  const [city, setCity] = useState('الرياض');
  const [price, setPrice] = useState('');
  const [count, setCount] = useState('1');
  const [age, setAge] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingListing) {
      setTitle(lang === 'ar' ? editingListing.titleAr : editingListing.titleEn);
      setCategory(
        editingListing.categoryEn === 'Camels'
          ? 'camels'
          : editingListing.categoryEn === 'Goats'
          ? 'goats'
          : 'sheep'
      );
      setBreed(lang === 'ar' ? editingListing.breedAr : editingListing.breedEn);
      setCity(lang === 'ar' ? editingListing.cityAr : editingListing.cityEn);
      setPrice(String(editingListing.priceSar));
      setCount(String(editingListing.count));
      setAge(lang === 'ar' ? editingListing.ageAr : editingListing.ageEn);
      setNotes(lang === 'ar' ? editingListing.notesAr : editingListing.notesEn);
    } else {
      setTitle('');
      setCategory('sheep');
      setBreed(lang === 'ar' ? 'نجدي' : 'Najdi');
      setCity(lang === 'ar' ? 'الرياض' : 'Riyadh');
      setPrice('');
      setCount('1');
      setAge(lang === 'ar' ? 'سنة' : '12 months');
      setNotes('');
    }
  }, [open, editingListing, lang]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numPrice = Number(price);
    const numCount = Number(count);
    if (!title.trim() || !numPrice || numPrice <= 0) {
      setError(
        lang === 'ar'
          ? 'يرجى إدخال عنوان العرض وسعر صحيح بالريال السعودي.'
          : 'Please enter a listing title and valid price in SAR.'
      );
      return;
    }

    const catMap = {
      sheep: { ar: 'الأغنام', en: 'Sheep', img: ASSET_PATHS.najdi },
      camels: { ar: 'الإبل', en: 'Camels', img: ASSET_PATHS.camel },
      goats: { ar: 'الماعز', en: 'Goats', img: ASSET_PATHS.aradi },
    };

    onSave({
      titleAr: title.trim(),
      titleEn: title.trim(),
      breedAr: breed.trim() || catMap[category].ar,
      breedEn: breed.trim() || catMap[category].en,
      categoryAr: catMap[category].ar,
      categoryEn: catMap[category].en,
      cityAr: city.trim() || 'الرياض',
      cityEn: city.trim() || 'Riyadh',
      ageAr: age.trim() || 'سنة',
      ageEn: age.trim() || '1 year',
      count: numCount > 0 ? numCount : 1,
      priceSar: numPrice,
      status: editingListing ? editingListing.status : 'pending',
      imageUrl: editingListing ? editingListing.imageUrl : catMap[category].img,
      notesAr: notes.trim(),
      notesEn: notes.trim(),
    });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      lang={lang}
      maxWidth="max-w-xl"
      title={
        editingListing
          ? lang === 'ar'
            ? 'تعديل بيانات العرض'
            : 'Edit listing details'
          : lang === 'ar'
          ? 'إضافة عرض جديد'
          : 'Create new listing'
      }
      description={
        lang === 'ar'
          ? 'يتم حفظ التغييرات محلياً لأغراض المعاينة فقط.'
          : 'Changes are stored in local preview state only.'
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button type="submit" form="rifad-listing-form">
            {editingListing
              ? lang === 'ar'
                ? 'حفظ التعديلات'
                : 'Save changes'
              : lang === 'ar'
              ? 'إرسال للمراجعة'
              : 'Submit for review'}
          </Button>
        </>
      }
    >
      <form id="rifad-listing-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <InlineNotice tone="warning">{error}</InlineNotice>}
        <Field label={lang === 'ar' ? 'عنوان العرض' : 'Listing title'}>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              lang === 'ar'
                ? 'مثال: فحل نجدي جذع موثّق السلالة'
                : 'e.g., Purebred Najdi yearling ram'
            }
          />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={lang === 'ar' ? 'الفئة' : 'Category'}>
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value as 'sheep' | 'camels' | 'goats')}
            >
              <option value="sheep">{lang === 'ar' ? 'الأغنام' : 'Sheep'}</option>
              <option value="camels">{lang === 'ar' ? 'الإبل' : 'Camels'}</option>
              <option value="goats">{lang === 'ar' ? 'الماعز' : 'Goats'}</option>
            </Select>
          </Field>
          <Field label={lang === 'ar' ? 'السلالة' : 'Breed'}>
            <Input value={breed} onChange={(e) => setBreed(e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label={lang === 'ar' ? 'السعر (ر.س)' : 'Price (SAR)'}>
            <Input
              type="number"
              min="1"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="tabular-nums"
              placeholder="12000"
            />
          </Field>
          <Field label={lang === 'ar' ? 'العدد (رأس)' : 'Head count'}>
            <Input
              type="number"
              min="1"
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className="tabular-nums"
            />
          </Field>
          <Field label={lang === 'ar' ? 'العمر' : 'Age'}>
            <Input value={age} onChange={(e) => setAge(e.target.value)} />
          </Field>
        </div>
        <Field label={lang === 'ar' ? 'المدينة' : 'City'}>
          <Input value={city} onChange={(e) => setCity(e.target.value)} />
        </Field>
        <Field label={lang === 'ar' ? 'ملاحظات وحالة التحصين' : 'Notes & health status'}>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              lang === 'ar'
                ? 'اذكر تفاصيل الفحص البيطري وموقع المعاينة المتاح.'
                : 'Describe vaccination records and inspection availability.'
            }
          />
        </Field>
      </form>
    </Dialog>
  );
}

export function ConfirmDialog({
  open,
  lang,
  title,
  description,
  confirmLabel,
  danger = false,
  onClose,
  onConfirm,
}: {
  open: boolean;
  lang: Language;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      lang={lang}
      maxWidth="max-w-md"
      title={title}
      description={description}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-xs text-[#756F65] leading-relaxed">
        {lang === 'ar'
          ? 'يمكنك التراجع أو تحديث البيانات لاحقاً ضمن بيئة المعاينة.'
          : 'You can modify or restore records within this preview session.'}
      </p>
    </Dialog>
  );
}

export function AdminBoundaryDialog({
  open,
  lang,
  onClose,
}: {
  open: boolean;
  lang: Language;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      lang={lang}
      maxWidth="max-w-md"
      title={lang === 'ar' ? 'لوحة الإدارة المنفصلة' : 'Separate Admin Console'}
      footer={
        <Button onClick={onClose}>{lang === 'ar' ? 'حسناً' : 'Understood'}</Button>
      }
    >
      <div className="space-y-3">
        <div className="w-10 h-10 rounded-full bg-[#F3EBDD] text-[#4E3B29] flex items-center justify-center">
          <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
        </div>
        <p className="text-sm text-[#29251F] leading-relaxed">
          {lang === 'ar'
            ? 'هذا الاختصار يظهر حصراً للمشرفين المصرّح لهم. لوحة الإدارة المستقلة خارج نطاق إعادة تصميم مركز الحساب الحالي ولم يتم تعديلها.'
            : 'This shortcut is visible strictly to authorized administrators. The standalone administration dashboard is intentionally outside the scope of this Account Center redesign.'}
        </p>
      </div>
    </Dialog>
  );
}
