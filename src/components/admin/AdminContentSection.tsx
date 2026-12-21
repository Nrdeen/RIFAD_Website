import { useState } from 'react';
import { HelpCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import type { FAQ } from '../../types/marketplace';
import { api } from '../../lib/api';
import { Modal } from '../Modal';

interface AdminContentSectionProps {
  faqs: FAQ[];
  isEn?: boolean;
  onRefreshData?: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export function AdminContentSection({
  faqs,
  isEn = false,
  onRefreshData,
  onNotify,
}: AdminContentSectionProps) {
  const t = (ar: string, en: string) => (isEn ? en : ar);
  const [faqModalOpen, setFaqModalOpen] = useState(false);
  const [editFaqTarget, setEditFaqTarget] = useState<FAQ | null>(null);
  const [deleteFaqTarget, setDeleteFaqTarget] = useState<FAQ | null>(null);
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');
  const [faqBusy, setFaqBusy] = useState(false);
  const [faqError, setFaqError] = useState('');

  const openCreateFaq = () => {
    setEditFaqTarget(null);
    setFaqQuestion('');
    setFaqAnswer('');
    setFaqError('');
    setFaqModalOpen(true);
  };

  const openEditFaq = (faq: FAQ) => {
    setEditFaqTarget(faq);
    setFaqQuestion(faq.question);
    setFaqAnswer(faq.answer);
    setFaqError('');
    setFaqModalOpen(true);
  };

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (faqBusy) return;
    setFaqBusy(true);
    setFaqError('');
    try {
      const payload = { question: faqQuestion.trim(), answer: faqAnswer.trim() };
      if (editFaqTarget) {
        await api.updateFaq(editFaqTarget.id, payload);
        onNotify?.(t('تم تحديث السؤال الشائع', 'FAQ updated.'));
      } else {
        await api.createFaq(payload);
        onNotify?.(t('تمت إضافة السؤال الشائع الجديد', 'New FAQ created.'));
      }
      await onRefreshData?.();
      setFaqModalOpen(false);
    } catch (err: any) {
      setFaqError(err?.message || t('تعذر حفظ السؤال الشائع', 'Failed to save FAQ.'));
    } finally {
      setFaqBusy(false);
    }
  };

  const handleDeleteFaq = async () => {
    if (!deleteFaqTarget || faqBusy) return;
    setFaqBusy(true);
    try {
      await api.deleteFaq(deleteFaqTarget.id);
      await onRefreshData?.();
      onNotify?.(t('تم حذف السؤال الشائع', 'FAQ deleted.'));
      setDeleteFaqTarget(null);
    } catch (err: any) {
      onNotify?.(err?.message || t('تعذر حذف السؤال الشائع', 'Failed to delete FAQ.'));
    } finally {
      setFaqBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--color-ink)]">
          <HelpCircle size={15} className="text-[var(--color-subtle)]" aria-hidden="true" />
          <span>{t(`الأسئلة الشائعة (${faqs.length})`, `Frequently asked questions (${faqs.length})`)}</span>
        </div>
        <button
          type="button"
          onClick={openCreateFaq}
          className="h-8 px-3.5 rounded-md bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Plus size={13} aria-hidden="true" />
          <span>{t('سؤال جديد', 'New FAQ')}</span>
        </button>
      </div>

      <div className="mirbah-card divide-y divide-[var(--color-border)]">
        {faqs.length === 0 ? (
          <p className="p-10 text-center text-[12.5px] text-[var(--color-muted)]">
            {t('لا توجد أسئلة شائعة مضافة.', 'No FAQs added yet.')}
          </p>
        ) : (
          faqs.map((item) => (
            <div
              key={item.id}
              className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
            >
              <div className="space-y-1 max-w-3xl">
                <p className="text-[13.5px] font-semibold text-[var(--color-ink)]">{item.question}</p>
                <p className="text-[12.5px] text-[var(--color-muted)] leading-relaxed">{item.answer}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditFaq(item)}
                  className="h-7 px-2.5 rounded-md border border-[var(--color-border)] hover:bg-[var(--color-cream)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Pencil size={12} aria-hidden="true" />
                  <span>{t('تعديل', 'Edit')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteFaqTarget(item)}
                  className="h-7 px-2.5 rounded-md border border-[var(--admin-neg)]/30 text-[var(--admin-neg)] hover:bg-[var(--admin-neg-bg)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 size={12} aria-hidden="true" />
                  <span>{t('حذف', 'Delete')}</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <Modal
        open={faqModalOpen}
        onClose={() => setFaqModalOpen(false)}
        title={editFaqTarget ? t('تعديل السؤال الشائع', 'Edit FAQ') : t('إضافة سؤال شائع', 'Create FAQ')}
        size="md"
      >
        <form onSubmit={handleSaveFaq} className="space-y-4">
          {faqError && (
            <p className="p-2.5 rounded-md bg-[var(--admin-neg-bg)] border border-[var(--admin-neg)]/30 text-[12px] text-[var(--admin-neg)]">
              {faqError}
            </p>
          )}
          <div>
            <label className="block text-[12px] font-semibold mb-1">{t('نص السؤال', 'Question')}</label>
            <input
              type="text"
              value={faqQuestion}
              onChange={(e) => setFaqQuestion(e.target.value)}
              required
              className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1">{t('الإجابة', 'Answer')}</label>
            <textarea
              rows={4}
              value={faqAnswer}
              onChange={(e) => setFaqAnswer(e.target.value)}
              required
              className="w-full p-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFaqModalOpen(false)}
              className="h-9 px-3.5 rounded-md border border-[var(--color-border)] text-[12px] font-medium cursor-pointer"
            >
              {t('إلغاء', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={faqBusy}
              className="h-9 px-4 rounded-md bg-[var(--color-green)] text-white text-[12px] font-medium cursor-pointer"
            >
              {faqBusy ? t('جاري الحفظ...', 'Saving...') : t('حفظ السؤال', 'Save FAQ')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteFaqTarget)}
        onClose={() => setDeleteFaqTarget(null)}
        title={t('حذف السؤال الشائع', 'Delete FAQ')}
        size="md"
      >
        <div className="space-y-4">
          <p className="text-[13px] text-[var(--color-muted)]">
            {t('هل أنت متأكد من حذف هذا السؤال؟', 'Are you sure you want to delete this FAQ?')}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteFaqTarget(null)}
              className="h-9 px-3.5 rounded-md border border-[var(--color-border)] text-[12px] font-medium cursor-pointer"
            >
              {t('إلغاء', 'Cancel')}
            </button>
            <button
              type="button"
              disabled={faqBusy}
              onClick={handleDeleteFaq}
              className="h-9 px-4 rounded-md bg-[var(--admin-neg)] text-white text-[12px] font-medium cursor-pointer"
            >
              {t('حذف', 'Delete')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}