import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  CalendarClock,
  Eye,
  History,
  Monitor,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Tablet,
  Undo2,
  XCircle,
} from 'lucide-react';
import { cmsApi, CmsApiError, type AdminDoc } from '../../../lib/cms/client';
import { CMS_DOC_LABELS, SEO_PAGE_PATHS } from '../../../lib/cms/defaults';
import type {
  CmsDocKey,
  CmsDocMap,
  CmsDocumentMeta,
  CmsRevisionSummary,
  CmsScheduleSummary,
  CmsValidationIssue,
} from '../../../lib/cms/types';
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
  formatRiyadh,
  isoToRiyadhLocal,
  riyadhLocalToIso,
  useAdminT,
  type AdminLabel,
} from './adminCmsUi';
import type { FormEnv } from './CmsFormFields';
import { deepEqual } from './formPath';

/* ------------------------------------------------------------ Permissions */

export interface CmsPermissionSet {
  staffRole: string;
  has: (permission: string) => boolean;
}

export function makePermissionSet(staffRole: string, permissions: string[]): CmsPermissionSet {
  const set = new Set(permissions);
  return { staffRole, has: (p) => set.has('*') || set.has(p) };
}

const DOC_PERMISSION: Partial<Record<CmsDocKey, string>> = {
  branding: 'cms:branding',
  navigation: 'cms:navigation',
  footer: 'cms:navigation',
};

export function docCapabilities(perms: CmsPermissionSet, key: CmsDocKey) {
  const docPerm = DOC_PERMISSION[key];
  const docOk = !docPerm || perms.has(docPerm);
  return {
    view: perms.has('cms:view'),
    edit: perms.has('cms:edit') && docOk,
    publish: perms.has('cms:publish') && docOk,
    schedule: perms.has('cms:schedule') && perms.has('cms:publish') && docOk,
    restore: perms.has('cms:restore') && docOk,
    legal: perms.has('cms:legal'),
    docPermission: docPerm || null,
  };
}

/* ------------------------------------------------------------ Hook */

type Busy = '' | 'load' | 'save' | 'publish' | 'schedule' | 'unpublish' | 'discard' | 'reset' | 'restore';

export function useCmsDocument<K extends CmsDocKey>(key: K) {
  const [doc, setDoc] = useState<AdminDoc<K> | null>(null);
  const [working, setWorking] = useState<CmsDocMap[K] | null>(null);
  const [issues, setIssues] = useState<CmsValidationIssue[]>([]);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState<Busy>('load');

  const load = useCallback(async () => {
    setBusy('load');
    try {
      const res = await cmsApi.document(key);
      setDoc(res);
      setWorking(res.draft);
      setIssues([]);
      setError('');
      setConflict(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل المحتوى');
    } finally {
      setBusy('');
    }
  }, [key]);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = Boolean(doc && working && !deepEqual(working, doc.draft));

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const handleError = (err: unknown) => {
    if (err instanceof CmsApiError) {
      if (err.status === 409 && err.code === 'cms_conflict') setConflict(true);
      if (err.issues.length) setIssues(err.issues);
    }
    setError(err instanceof Error ? err.message : 'تعذر تنفيذ العملية');
  };

  const applyMeta = (meta: CmsDocumentMeta, draft?: CmsDocMap[K]) => {
    setDoc((prev) => (prev ? { ...prev, meta, draft: draft ?? prev.draft } : prev));
  };

  /** Saves pending edits; returns the fresh meta (or null on failure). */
  const save = async (baseOverride?: number): Promise<CmsDocumentMeta | null> => {
    if (!doc || !working) return null;
    setBusy('save');
    setError('');
    try {
      const res = await cmsApi.saveDraft(key, working, baseOverride ?? doc.meta.draftRevision);
      setDoc({ ...doc, meta: res.meta, draft: res.draft });
      setWorking(res.draft);
      setIssues(res.warnings);
      setConflict(false);
      return res.meta;
    } catch (err) {
      handleError(err);
      return null;
    } finally {
      setBusy('');
    }
  };

  const ensureSaved = async (): Promise<CmsDocumentMeta | null> => (dirty ? save() : doc?.meta ?? null);

  const run = async (kind: Busy, fn: () => Promise<void>) => {
    setBusy(kind);
    setError('');
    try {
      await fn();
      return true;
    } catch (err) {
      handleError(err);
      return false;
    } finally {
      setBusy('');
    }
  };

  return {
    doc,
    working,
    setWorking,
    issues,
    setIssues,
    error,
    setError,
    conflict,
    busy,
    dirty,
    load,
    save,
    ensureSaved,
    publish: async (note: string) => {
      const meta = await ensureSaved();
      if (!meta) return false;
      return run('publish', async () => {
        const res = await cmsApi.publish(key, meta.draftRevision, note);
        applyMeta(res.meta);
        await load();
      });
    },
    schedule: async (runAtIso: string, note: string) => {
      const meta = await ensureSaved();
      if (!meta) return false;
      return run('schedule', async () => {
        await cmsApi.schedule(key, runAtIso, meta.draftRevision, note);
        await load();
      });
    },
    unpublish: () =>
      run('unpublish', async () => {
        await cmsApi.unpublish(key);
        await load();
      }),
    discard: () =>
      run('discard', async () => {
        if (!doc) return;
        await cmsApi.discard(key, doc.meta.draftRevision);
        await load();
      }),
    resetDefault: () =>
      run('reset', async () => {
        if (!doc) return;
        await cmsApi.resetDefault(key, doc.meta.draftRevision);
        await load();
      }),
    restore: (revisionId: string, mode: 'draft' | 'publish') =>
      run('restore', async () => {
        await cmsApi.restore(revisionId, mode);
        await load();
      }),
    overwriteLatest: async () => {
      try {
        const latest = await cmsApi.document(key);
        return save(latest.meta.draftRevision);
      } catch (err) {
        handleError(err);
        return null;
      }
    },
  };
}

/* ------------------------------------------------------------ Workspace UI */

const ACTION_LABELS: Record<string, AdminLabel> = {
  publish: { ar: 'نشر', en: 'Publish' },
  scheduled_publish: { ar: 'نشر مجدول', en: 'Scheduled publish' },
  restore: { ar: 'استعادة', en: 'Restore' },
  unpublish: { ar: 'إلغاء النشر', en: 'Unpublish' },
  reset_default: { ar: 'إعادة للافتراضي', en: 'Reset to default' },
};

export function revisionActionLabel(action: string): AdminLabel {
  return ACTION_LABELS[action] || { ar: action, en: action };
}

export interface WorkspaceRenderArgs<K extends CmsDocKey> {
  value: CmsDocMap[K];
  onChange: (next: CmsDocMap[K]) => void;
  env: FormEnv;
}

export function CmsDocumentWorkspace<K extends CmsDocKey>({
  docKey,
  title,
  description,
  perms,
  envOptions,
  previewPath = '/',
  render,
  aside,
  onDirtyChange,
  onNotify,
  legalNote,
}: {
  docKey: K;
  title: AdminLabel;
  description?: AdminLabel;
  perms: CmsPermissionSet;
  envOptions: FormEnv['options'];
  previewPath?: string;
  render: (args: WorkspaceRenderArgs<K>) => ReactNode;
  aside?: (value: CmsDocMap[K]) => ReactNode;
  onDirtyChange?: (dirty: boolean) => void;
  onNotify?: (message: string) => void;
  legalNote?: boolean;
}) {
  const { t, l, isEn } = useAdminT();
  const state = useCmsDocument(docKey);
  const caps = docCapabilities(perms, docKey);
  const [dialog, setDialog] = useState<'' | 'publish' | 'schedule' | 'unpublish' | 'discard' | 'reset' | 'revisions' | 'preview' | 'conflict'>('');

  useEffect(() => {
    onDirtyChange?.(state.dirty);
  }, [state.dirty, onDirtyChange]);

  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  useEffect(() => {
    if (state.conflict) setDialog('conflict');
  }, [state.conflict]);

  const env: FormEnv = useMemo(
    () => ({ isEn, issues: state.issues, root: state.working, readOnly: !caps.edit, options: envOptions }),
    [isEn, state.issues, state.working, caps.edit, envOptions]
  );

  if (state.busy === 'load' && !state.doc) return <LoadingBlock label={t('جارٍ تحميل المحتوى…', 'Loading content…')} />;
  if (!state.doc || !state.working) {
    return (
      <EmptyState
        title={state.error || t('تعذر تحميل المحتوى', 'Failed to load content')}
        action={
          <CmsButton icon={<RefreshCw size={14} aria-hidden="true" />} onClick={() => void state.load()}>
            {t('إعادة المحاولة', 'Retry')}
          </CmsButton>
        }
      />
    );
  }

  const meta = state.doc.meta;
  const errors = state.issues.filter((i) => i.severity === 'error');
  const warnings = state.issues.filter((i) => i.severity === 'warning');
  const working = state.working;

  const notifyResult = (ok: boolean, message: string) => {
    if (ok) onNotify?.(message);
  };

  return (
    <div className="space-y-4">
      <CmsCard
        title={l(title)}
        description={l(description)}
        actions={
          <>
            {caps.edit && (
              <CmsButton
                variant="primary"
                icon={<Save size={14} aria-hidden="true" />}
                busy={state.busy === 'save'}
                disabled={!state.dirty}
                onClick={() =>
                  void state.save().then((m) => notifyResult(Boolean(m), t('تم حفظ المسودة — لم تُنشر بعد', 'Draft saved — not published yet')))
                }
              >
                {t('حفظ المسودة', 'Save draft')}
              </CmsButton>
            )}
            <CmsButton
              icon={<Eye size={14} aria-hidden="true" />}
              onClick={() => {
                if (state.dirty && caps.edit) {
                  void state.save().then((m) => m && setDialog('preview'));
                } else setDialog('preview');
              }}
            >
              {state.dirty && caps.edit ? t('حفظ ومعاينة', 'Save & preview') : t('معاينة', 'Preview')}
            </CmsButton>
            {caps.publish && (
              <CmsButton
                variant="gold"
                icon={<Send size={14} aria-hidden="true" />}
                disabled={!meta.hasDraft && !state.dirty}
                onClick={() => setDialog('publish')}
              >
                {t('نشر', 'Publish')}
              </CmsButton>
            )}
            {caps.schedule && (
              <CmsButton
                icon={<CalendarClock size={14} aria-hidden="true" />}
                disabled={!meta.hasDraft && !state.dirty}
                onClick={() => setDialog('schedule')}
              >
                {t('جدولة', 'Schedule')}
              </CmsButton>
            )}
            <CmsButton icon={<History size={14} aria-hidden="true" />} onClick={() => setDialog('revisions')}>
              {t('الإصدارات', 'Revisions')}
            </CmsButton>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#64716B]">
            {meta.publishedVersion > 0 ? (
              <StatusBadge tone="published">
                {t(`منشور — الإصدار ${meta.publishedVersion}`, `Published — v${meta.publishedVersion}`)}
              </StatusBadge>
            ) : meta.source === 'legacy' ? (
              <StatusBadge tone="legacy">{t('يعرض تخصيصات سابقة مستوردة', 'Showing imported legacy settings')}</StatusBadge>
            ) : (
              <StatusBadge tone="default">{t('يعرض التصميم المعتمد الافتراضي', 'Showing approved defaults')}</StatusBadge>
            )}
            {meta.hasDraft && <StatusBadge tone="draft">{t('مسودة غير منشورة', 'Unpublished draft')}</StatusBadge>}
            {state.dirty && <StatusBadge tone="draft">{t('تعديلات غير محفوظة', 'Unsaved changes')}</StatusBadge>}
            {meta.pendingSchedules > 0 && (
              <StatusBadge tone="scheduled">{t(`${meta.pendingSchedules} نشر مجدول`, `${meta.pendingSchedules} scheduled`)}</StatusBadge>
            )}
            <span>
              {t('آخر نشر:', 'Last published:')} {formatRiyadh(meta.publishedAt, isEn)}
              {meta.publishedBy ? ` — ${meta.publishedBy.name}` : ''}
            </span>
            {meta.draftUpdatedAt && (
              <span>
                · {t('آخر تعديل للمسودة:', 'Draft updated:')} {formatRiyadh(meta.draftUpdatedAt, isEn)}
                {meta.draftUpdatedBy ? ` — ${meta.draftUpdatedBy.name}` : ''}
              </span>
            )}
          </div>
          {!caps.edit && (
            <InlineAlert tone="info">
              {caps.docPermission
                ? t('العرض فقط: تعديل هذا القسم يتطلب صلاحية خاصة به.', 'View only: editing this area requires its dedicated permission.')
                : t('العرض فقط: لا تملك صلاحية تعديل المحتوى.', 'View only: you do not have content-editing permission.')}
            </InlineAlert>
          )}
          {legalNote && !caps.legal && caps.edit && (
            <InlineAlert tone="warning">
              {t(
                'تعديل الوثائق القانونية (شروط النشر، الخصوصية، الشروط، اتفاقية الخدمة) أو إضافة ادعاءات مالية جديدة يتطلب صلاحية المحتوى القانوني.',
                'Editing legal documents (rules, privacy, terms, agreement) or adding new financial claims requires the legal-content permission.'
              )}
            </InlineAlert>
          )}
          {state.error && (
            <InlineAlert tone="error" title={state.error}>
              {errors.length > 0 && t(`يوجد ${errors.length} حقل بحاجة إلى تصحيح (مظللة باللون الأحمر).`, `${errors.length} field(s) need attention (highlighted in red).`)}
            </InlineAlert>
          )}
          {!state.error && warnings.length > 0 && (
            <InlineAlert tone="warning" title={t('تم الحفظ مع ملاحظات', 'Saved with notes')}>
              <ul className="list-disc ps-4">
                {warnings.slice(0, 6).map((w, i) => (
                  <li key={i}>{w.message}</li>
                ))}
              </ul>
            </InlineAlert>
          )}
          {caps.edit && (
            <div className="flex flex-wrap gap-2 border-t border-[#E3E8E4] pt-3 dark:border-[var(--color-border)]">
              <CmsButton size="sm" variant="ghost" icon={<Undo2 size={13} aria-hidden="true" />} disabled={!state.dirty} onClick={() => state.setWorking(state.doc!.draft)}>
                {t('التراجع عن التعديلات غير المحفوظة', 'Revert unsaved edits')}
              </CmsButton>
              <CmsButton size="sm" variant="ghost" icon={<XCircle size={13} aria-hidden="true" />} disabled={!meta.hasDraft} onClick={() => setDialog('discard')}>
                {t('تجاهل المسودة', 'Discard draft')}
              </CmsButton>
              <CmsButton size="sm" variant="ghost" icon={<RotateCcw size={13} aria-hidden="true" />} onClick={() => setDialog('reset')}>
                {t('استعادة التصميم المعتمد', 'Restore approved defaults')}
              </CmsButton>
              {caps.publish && meta.publishedVersion > 0 && (
                <CmsButton size="sm" variant="ghost" onClick={() => setDialog('unpublish')}>
                  {t('إلغاء النشر', 'Unpublish')}
                </CmsButton>
              )}
            </div>
          )}
        </div>
      </CmsCard>

      <div className={aside ? 'grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]' : ''}>
        <div className="min-w-0 space-y-4">
          {render({ value: working, onChange: (next) => state.setWorking(next), env })}
        </div>
        {aside && <div className="space-y-4 xl:sticky xl:top-4 xl:self-start">{aside(working)}</div>}
      </div>

      <PublishDialog
        open={dialog === 'publish'}
        docKey={docKey}
        dirty={state.dirty}
        busy={state.busy === 'publish' || state.busy === 'save'}
        onClose={() => setDialog('')}
        onConfirm={(note) =>
          void state.publish(note).then((ok) => {
            if (ok) {
              setDialog('');
              onNotify?.(t('تم النشر — التغييرات ظاهرة الآن للزوار', 'Published — changes are now live'));
            }
          })
        }
      />
      <ScheduleDialog
        open={dialog === 'schedule'}
        docKey={docKey}
        busy={state.busy === 'schedule' || state.busy === 'save'}
        onClose={() => setDialog('')}
        onConfirm={(runAt, note) =>
          void state.schedule(runAt, note).then((ok) => {
            if (ok) {
              setDialog('');
              onNotify?.(t('تمت جدولة النشر', 'Publication scheduled'));
            }
          })
        }
        onCancelled={() => void state.load()}
      />
      <ConfirmDialog
        open={dialog === 'unpublish'}
        title={t('إلغاء نشر التخصيصات؟', 'Unpublish customizations?')}
        message={t(
          'سيعود هذا القسم في الموقع إلى المحتوى المعتمد الأساسي فوراً، ويُسجل ذلك كإصدار جديد يمكن التراجع عنه من سجل الإصدارات. لن تُحذف مسودتك.',
          'This area of the live site returns to the approved baseline immediately, recorded as a new revision you can roll back. Your draft is kept.'
        )}
        confirmLabel={t('إلغاء النشر', 'Unpublish')}
        tone="danger"
        busy={state.busy === 'unpublish'}
        onClose={() => setDialog('')}
        onConfirm={() =>
          void state.unpublish().then((ok) => {
            setDialog('');
            notifyResult(ok, t('تم إلغاء النشر والعودة للمحتوى المعتمد', 'Unpublished — approved baseline restored'));
          })
        }
      />
      <ConfirmDialog
        open={dialog === 'discard'}
        title={t('تجاهل المسودة؟', 'Discard draft?')}
        message={t('ستُحذف المسودة غير المنشورة وتعود المحررات إلى النسخة المنشورة حالياً. لا يتأثر الموقع.', 'The unpublished draft is removed and editors return to the published version. The live site is unaffected.')}
        confirmLabel={t('تجاهل المسودة', 'Discard draft')}
        tone="danger"
        busy={state.busy === 'discard'}
        onClose={() => setDialog('')}
        onConfirm={() =>
          void state.discard().then((ok) => {
            setDialog('');
            notifyResult(ok, t('تم تجاهل المسودة', 'Draft discarded'));
          })
        }
      />
      <ConfirmDialog
        open={dialog === 'reset'}
        title={t('استعادة التصميم المعتمد؟', 'Restore approved defaults?')}
        message={t(
          'ستُستبدل المسودة بالمحتوى والتصميم المعتمد الافتراضي لهذا القسم. لن يتغير الموقع حتى تنشر.',
          'The draft is replaced with the approved default content for this area. The live site does not change until you publish.'
        )}
        confirmLabel={t('استعادة الافتراضي إلى المسودة', 'Restore defaults to draft')}
        busy={state.busy === 'reset'}
        onClose={() => setDialog('')}
        onConfirm={() =>
          void state.resetDefault().then((ok) => {
            setDialog('');
            notifyResult(ok, t('تمت استعادة التصميم المعتمد في المسودة', 'Approved defaults restored to the draft'));
          })
        }
      />
      <ConfirmDialog
        open={dialog === 'conflict'}
        title={t('تم تعديل هذا القسم من مدير آخر', 'Another admin changed this area')}
        message={t(
          'حُفظت نسخة أحدث بعد أن بدأت التعديل. اختر تحميل أحدث نسخة (ستفقد تعديلاتك غير المحفوظة)، أو حفظ تعديلاتك فوقها بعد مراجعتها.',
          'A newer version was saved after you started editing. Load the latest version (losing your unsaved edits), or save your edits over it after reviewing.'
        )}
        confirmLabel={t('حفظ تعديلاتي فوق النسخة الأحدث', 'Save my edits over the latest')}
        busy={state.busy === 'save'}
        onClose={() => {
          setDialog('');
          void state.load();
        }}
        onConfirm={() =>
          void state.overwriteLatest().then((m) => {
            setDialog('');
            notifyResult(Boolean(m), t('تم حفظ تعديلاتك كأحدث مسودة', 'Your edits were saved as the latest draft'));
          })
        }
      >
        <p className="text-[12px] text-[#64716B]">{t('زر الإلغاء يحمّل أحدث نسخة من الخادم.', 'Cancel loads the latest server version.')}</p>
      </ConfirmDialog>
      <RevisionsDialog
        open={dialog === 'revisions'}
        docKey={docKey}
        canRestore={caps.restore && caps.edit}
        canPublish={caps.publish}
        busy={state.busy === 'restore'}
        onClose={() => setDialog('')}
        onRestore={(id, mode) =>
          void state.restore(id, mode).then((ok) => {
            if (ok) {
              setDialog('');
              onNotify?.(
                mode === 'publish'
                  ? t('تمت استعادة الإصدار ونشره', 'Revision restored and published')
                  : t('تمت استعادة الإصدار إلى المسودة', 'Revision restored to the draft')
              );
            }
          })
        }
      />
      <PreviewDialog open={dialog === 'preview'} initialPath={previewPath} onClose={() => setDialog('')} />
    </div>
  );
}

/* ------------------------------------------------------------ Change list */

function ChangeList({ changes }: { changes: Array<{ path: string; before: string; after: string; kind: string }> }) {
  const { t } = useAdminT();
  if (!changes.length) return <p className="text-[12.5px] text-[#64716B]">{t('لا توجد فروقات.', 'No differences.')}</p>;
  return (
    <div className="max-h-[45vh] overflow-auto rounded-lg border border-[#E3E8E4]">
      <table className="w-full text-[12px]">
        <thead className="sticky top-0 bg-[#F7F8F6] text-[#64716B]">
          <tr>
            <th className="px-2 py-1.5 text-start font-semibold">{t('الحقل', 'Field')}</th>
            <th className="px-2 py-1.5 text-start font-semibold">{t('قبل', 'Before')}</th>
            <th className="px-2 py-1.5 text-start font-semibold">{t('بعد', 'After')}</th>
          </tr>
        </thead>
        <tbody>
          {changes.slice(0, 200).map((c, i) => (
            <tr key={`${c.path}-${i}`} className="border-t border-[#E3E8E4] align-top">
              <td className="px-2 py-1.5 font-mono text-[11px] text-[#103D35]" dir="ltr">
                {c.path}
              </td>
              <td className="max-w-[240px] break-words px-2 py-1.5 text-[#912018]">{c.before || '—'}</td>
              <td className="max-w-[240px] break-words px-2 py-1.5 text-[#0F5132]">{c.after || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {changes.length > 200 && <p className="px-2 py-1.5 text-[11px] text-[#64716B]">+{changes.length - 200}</p>}
    </div>
  );
}

function PublishDialog({
  open,
  docKey,
  dirty,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  docKey: CmsDocKey;
  dirty: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: (note: string) => void;
}) {
  const { t } = useAdminT();
  const [note, setNote] = useState('');
  const [changes, setChanges] = useState<Array<{ path: string; before: string; after: string; kind: string }> | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    setNote('');
    setChanges(null);
    setError('');
    cmsApi
      .compare(docKey, 'published', 'draft')
      .then((res) => setChanges(res.changes))
      .catch((err) => setError(err instanceof Error ? err.message : ''));
  }, [open, docKey]);
  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title={t('مراجعة التغييرات ثم النشر', 'Review changes, then publish')} size="lg">
      <div className="space-y-3">
        <InlineAlert tone="warning">
          {t(
            'بعد النشر تظهر التغييرات لجميع الزوار مباشرة (ويتم تحديث النسخ المخزنة). يمكنك التراجع لاحقاً من سجل الإصدارات.',
            'After publishing, changes are live for all visitors (caches refresh). You can roll back later from revision history.'
          )}
        </InlineAlert>
        {dirty && <InlineAlert tone="info">{t('سيتم حفظ تعديلاتك غير المحفوظة أولاً.', 'Your unsaved edits will be saved first.')}</InlineAlert>}
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        {changes === null && !error ? (
          <LoadingBlock label={t('جارٍ حساب الفروقات…', 'Computing differences…')} />
        ) : (
          changes && <ChangeList changes={changes} />
        )}
        {dirty && changes && (
          <p className="text-[11.5px] text-[#64716B]">{t('القائمة تعكس آخر مسودة محفوظة.', 'The list reflects the last saved draft.')}</p>
        )}
        <FieldShell label={t('ملاحظة الإصدار (اختياري)', 'Release note (optional)')}>
          <input className={INPUT_CLASS} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
        </FieldShell>
        <div className="flex justify-end gap-2 border-t border-[#E3E8E4] pt-3">
          <CmsButton onClick={onClose} disabled={busy}>
            {t('إلغاء', 'Cancel')}
          </CmsButton>
          <CmsButton variant="gold" icon={<Send size={14} aria-hidden="true" />} busy={busy} onClick={() => onConfirm(note.trim())}>
            {t('تأكيد النشر', 'Confirm publish')}
          </CmsButton>
        </div>
      </div>
    </Modal>
  );
}

function ScheduleDialog({
  open,
  docKey,
  busy,
  onClose,
  onConfirm,
  onCancelled,
}: {
  open: boolean;
  docKey: CmsDocKey;
  busy: boolean;
  onClose: () => void;
  onConfirm: (runAtIso: string, note: string) => void;
  onCancelled: () => void;
}) {
  const { t, isEn } = useAdminT();
  const [local, setLocal] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [schedules, setSchedules] = useState<CmsScheduleSummary[]>([]);
  const [cancelling, setCancelling] = useState('');

  const loadSchedules = useCallback(() => {
    cmsApi
      .schedules()
      .then((res) => setSchedules(res.schedules.filter((s) => s.docKey === docKey && (s.status === 'pending' || s.status === 'running'))))
      .catch(() => setSchedules([]));
  }, [docKey]);

  useEffect(() => {
    if (!open) return;
    setLocal(isoToRiyadhLocal(new Date(Date.now() + 60 * 60 * 1000).toISOString()));
    setNote('');
    setError('');
    loadSchedules();
  }, [open, loadSchedules]);

  const submit = () => {
    const iso = riyadhLocalToIso(local);
    if (!iso || Date.parse(iso) <= Date.now()) {
      setError(t('اختر موعداً في المستقبل', 'Choose a future time'));
      return;
    }
    onConfirm(iso, note.trim());
  };

  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title={t('جدولة النشر', 'Schedule publication')} size="md">
      <div className="space-y-3">
        <p className="text-[12.5px] text-[#64716B]">
          {t(
            'تُحفظ المسودة الحالية وتُنشر تلقائياً في الموعد المحدد بتوقيت الرياض، حتى لو أُعيد تشغيل الخادم.',
            'The current draft is saved and published automatically at the chosen Riyadh time, even across server restarts.'
          )}
        </p>
        <FieldShell label={t('موعد النشر (توقيت الرياض)', 'Publish at (Riyadh time)')}>
          <input type="datetime-local" dir="ltr" className={INPUT_CLASS} value={local} onChange={(e) => setLocal(e.target.value)} />
        </FieldShell>
        <FieldShell label={t('ملاحظة (اختياري)', 'Note (optional)')}>
          <input className={INPUT_CLASS} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
        </FieldShell>
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        {schedules.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[12px] font-semibold">{t('عمليات نشر مجدولة لهذا القسم', 'Scheduled for this area')}</p>
            {schedules.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 rounded-md border border-[#E3E8E4] px-2.5 py-1.5 text-[12px]">
                <span>
                  {formatRiyadh(s.runAt, isEn)} {s.note ? `— ${s.note}` : ''}
                </span>
                <CmsButton
                  size="sm"
                  variant="danger"
                  busy={cancelling === s.id}
                  onClick={() => {
                    setCancelling(s.id);
                    cmsApi
                      .cancelSchedule(s.id)
                      .then(() => {
                        loadSchedules();
                        onCancelled();
                      })
                      .catch((err) => setError(err instanceof Error ? err.message : ''))
                      .finally(() => setCancelling(''));
                  }}
                >
                  {t('إلغاء الجدولة', 'Cancel')}
                </CmsButton>
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-end gap-2 border-t border-[#E3E8E4] pt-3">
          <CmsButton onClick={onClose} disabled={busy}>
            {t('إغلاق', 'Close')}
          </CmsButton>
          <CmsButton variant="primary" icon={<CalendarClock size={14} aria-hidden="true" />} busy={busy} onClick={submit}>
            {t('تأكيد الجدولة', 'Confirm schedule')}
          </CmsButton>
        </div>
      </div>
    </Modal>
  );
}

export function RevisionsDialog({
  open,
  docKey,
  canRestore,
  canPublish,
  busy,
  onClose,
  onRestore,
}: {
  open: boolean;
  docKey: CmsDocKey;
  canRestore: boolean;
  canPublish: boolean;
  busy: boolean;
  onClose: () => void;
  onRestore: (revisionId: string, mode: 'draft' | 'publish') => void;
}) {
  const { t, l, isEn } = useAdminT();
  const [revisions, setRevisions] = useState<CmsRevisionSummary[] | null>(null);
  const [error, setError] = useState('');
  const [compareId, setCompareId] = useState('');
  const [compareAgainst, setCompareAgainst] = useState<'published' | 'draft' | 'default'>('published');
  const [changes, setChanges] = useState<Array<{ path: string; before: string; after: string; kind: string }> | null>(null);
  const [pending, setPending] = useState<{ id: string; mode: 'draft' | 'publish' } | null>(null);

  useEffect(() => {
    if (!open) return;
    setRevisions(null);
    setError('');
    setCompareId('');
    setChanges(null);
    cmsApi
      .revisions(docKey)
      .then((res) => setRevisions(res.revisions))
      .catch((err) => setError(err instanceof Error ? err.message : ''));
  }, [open, docKey]);

  useEffect(() => {
    if (!compareId) return;
    setChanges(null);
    cmsApi
      .compare(docKey, compareAgainst, compareId)
      .then((res) => setChanges(res.changes))
      .catch((err) => setError(err instanceof Error ? err.message : ''));
  }, [compareId, compareAgainst, docKey]);

  return (
    <Modal open={open} onClose={onClose} title={t('سجل الإصدارات والاستعادة', 'Revision history & restore')} size="xl">
      <div className="space-y-3">
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        {revisions === null && !error ? (
          <LoadingBlock label={t('جارٍ التحميل…', 'Loading…')} />
        ) : revisions && revisions.length === 0 ? (
          <EmptyState title={t('لا توجد إصدارات منشورة بعد', 'No published revisions yet')} text={t('يظهر هنا كل نشر أو استعادة مع إمكانية المقارنة والتراجع.', 'Every publish or restore appears here for comparison and rollback.')} />
        ) : (
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <ul className="max-h-[60vh] space-y-1.5 overflow-y-auto">
              {revisions?.map((r) => (
                <li key={r.id} className={`rounded-lg border px-3 py-2 ${compareId === r.id ? 'border-[#176B53] bg-[#F7F8F6]' : 'border-[#E3E8E4]'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12.5px] font-bold">
                      v{r.version} · {l(revisionActionLabel(r.action))}
                    </span>
                    <span className="text-[11px] text-[#64716B]">{formatRiyadh(r.createdAt, isEn)}</span>
                  </div>
                  <p className="text-[11.5px] text-[#64716B]">
                    {r.createdBy?.name || t('النظام', 'System')}
                    {r.note ? ` — ${r.note}` : ''}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <CmsButton size="sm" onClick={() => setCompareId(r.id)}>
                      {t('مقارنة', 'Compare')}
                    </CmsButton>
                    {canRestore && (
                      <CmsButton size="sm" onClick={() => setPending({ id: r.id, mode: 'draft' })}>
                        {t('استعادة كمسودة', 'Restore as draft')}
                      </CmsButton>
                    )}
                    {canRestore && canPublish && (
                      <CmsButton size="sm" variant="gold" onClick={() => setPending({ id: r.id, mode: 'publish' })}>
                        {t('استعادة ونشر', 'Restore & publish')}
                      </CmsButton>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-2">
              {compareId ? (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span>{t('مقارنة الإصدار المحدد مع:', 'Compare selected revision with:')}</span>
                    <select className={`${INPUT_CLASS} w-auto`} value={compareAgainst} onChange={(e) => setCompareAgainst(e.target.value as typeof compareAgainst)}>
                      <option value="published">{t('المنشور حالياً', 'Currently published')}</option>
                      <option value="draft">{t('المسودة الحالية', 'Current draft')}</option>
                      <option value="default">{t('التصميم المعتمد الافتراضي', 'Approved defaults')}</option>
                    </select>
                  </div>
                  <p className="text-[11px] text-[#64716B]">
                    {t('"قبل" = المرجع المختار، "بعد" = الإصدار المحدد.', '"Before" = chosen reference, "After" = selected revision.')}
                  </p>
                  {changes === null ? <LoadingBlock label={t('جارٍ المقارنة…', 'Comparing…')} /> : <ChangeList changes={changes} />}
                </>
              ) : (
                <EmptyState title={t('اختر إصداراً للمقارنة', 'Select a revision to compare')} />
              )}
            </div>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={pending !== null}
        title={pending?.mode === 'publish' ? t('استعادة الإصدار ونشره؟', 'Restore and publish this revision?') : t('استعادة الإصدار كمسودة؟', 'Restore this revision as a draft?')}
        message={
          pending?.mode === 'publish'
            ? t('سيصبح هذا الإصدار هو المنشور فوراً ويُسجل كإصدار جديد.', 'This revision goes live immediately and is recorded as a new revision.')
            : t('ستُستبدل المسودة الحالية بمحتوى هذا الإصدار دون تغيير الموقع.', 'The current draft is replaced with this revision without changing the live site.')
        }
        confirmLabel={pending?.mode === 'publish' ? t('استعادة ونشر', 'Restore & publish') : t('استعادة كمسودة', 'Restore as draft')}
        busy={busy}
        onClose={() => setPending(null)}
        onConfirm={() => {
          if (pending) onRestore(pending.id, pending.mode);
          setPending(null);
        }}
      />
    </Modal>
  );
}

/* ------------------------------------------------------------ Preview */

const PREVIEW_DEVICES = [
  { id: 'desktop', width: 1280, Icon: Monitor, label: { ar: 'سطح المكتب', en: 'Desktop' } },
  { id: 'tablet', width: 820, Icon: Tablet, label: { ar: 'جهاز لوحي', en: 'Tablet' } },
  { id: 'mobile', width: 390, Icon: Smartphone, label: { ar: 'جوال', en: 'Mobile' } },
] as const;

export function buildPreviewUrl(path: string, lang: 'ar' | 'en', theme: 'light' | 'dark', atIso: string | null): string {
  const url = new URL(path || '/', window.location.origin);
  url.searchParams.set('cms_preview', '1');
  url.searchParams.set('cms_lang', lang);
  url.searchParams.set('cms_theme', theme);
  if (atIso) url.searchParams.set('cms_at', atIso);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function PreviewDialog({ open, initialPath, onClose }: { open: boolean; initialPath: string; onClose: () => void }) {
  const { t, l, isEn } = useAdminT();
  const [path, setPath] = useState(initialPath);
  const [device, setDevice] = useState<(typeof PREVIEW_DEVICES)[number]['id']>('desktop');
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [atLocal, setAtLocal] = useState('');
  const [nonce, setNonce] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(1000);

  useEffect(() => {
    if (open) setPath(initialPath);
  }, [open, initialPath]);

  useEffect(() => {
    if (!open || !containerRef.current || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => setContainerWidth(entries[0]?.contentRect.width || 1000));
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [open]);

  const width = PREVIEW_DEVICES.find((d) => d.id === device)!.width;
  const scale = Math.min(1, containerWidth / width);
  const atIso = atLocal ? riyadhLocalToIso(atLocal) : null;
  const src = open ? buildPreviewUrl(path, lang, theme, atIso) : 'about:blank';
  const pages = Object.entries(SEO_PAGE_PATHS);

  return (
    <Modal open={open} onClose={onClose} title={t('معاينة قبل النشر', 'Preview before publishing')} subtitle={t('تعرض المسودات المحفوظة — لا يراها الزوار', 'Shows saved drafts — visitors cannot see this')} size="xl">
      <div className="space-y-3">
        <div className="flex flex-wrap items-end gap-2">
          <label className="space-y-1 text-[11.5px] text-[#64716B]">
            <span>{t('الصفحة', 'Page')}</span>
            <select className={`${INPUT_CLASS} w-auto`} value={path} onChange={(e) => setPath(e.target.value)}>
              {!pages.some(([, p]) => p === path) && <option value={path}>{path}</option>}
              {pages.map(([key, p]) => (
                <option key={key} value={p}>
                  {l(CMS_PAGE_LABELS[key] || { ar: key, en: key })} — {p}
                </option>
              ))}
            </select>
          </label>
          <div role="group" aria-label={t('الجهاز', 'Device')} className="flex gap-1">
            {PREVIEW_DEVICES.map((d) => (
              <CmsButton key={d.id} size="sm" variant={device === d.id ? 'primary' : 'secondary'} icon={<d.Icon size={13} aria-hidden="true" />} aria-pressed={device === d.id} onClick={() => setDevice(d.id)}>
                {l(d.label)}
              </CmsButton>
            ))}
          </div>
          <div role="group" aria-label={t('اللغة', 'Language')} className="flex gap-1">
            <CmsButton size="sm" variant={lang === 'ar' ? 'primary' : 'secondary'} aria-pressed={lang === 'ar'} onClick={() => setLang('ar')}>
              العربية
            </CmsButton>
            <CmsButton size="sm" variant={lang === 'en' ? 'primary' : 'secondary'} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
              English
            </CmsButton>
          </div>
          <div role="group" aria-label={t('المظهر', 'Theme')} className="flex gap-1">
            <CmsButton size="sm" variant={theme === 'light' ? 'primary' : 'secondary'} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>
              {t('فاتح', 'Light')}
            </CmsButton>
            <CmsButton size="sm" variant={theme === 'dark' ? 'primary' : 'secondary'} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>
              {t('داكن', 'Dark')}
            </CmsButton>
          </div>
          <label className="space-y-1 text-[11.5px] text-[#64716B]">
            <span>{t('معاينة في وقت محدد (اختياري)', 'Preview at time (optional)')}</span>
            <input type="datetime-local" dir="ltr" className={`${INPUT_CLASS} w-auto`} value={atLocal} onChange={(e) => setAtLocal(e.target.value)} />
          </label>
          <CmsButton size="sm" icon={<RefreshCw size={13} aria-hidden="true" />} onClick={() => setNonce((n) => n + 1)}>
            {t('تحديث', 'Reload')}
          </CmsButton>
          <a href={src} target="_blank" rel="noopener noreferrer" className="text-[12px] font-semibold text-[#176B53] underline">
            {t('فتح في نافذة جديدة', 'Open in new tab')}
          </a>
        </div>
        <div ref={containerRef} className="overflow-hidden rounded-lg border border-[#E3E8E4] bg-[#F7F8F6]">
          <div style={{ width: width * scale, height: 720 * scale }} className="mx-auto">
            <iframe
              key={`${src}-${nonce}`}
              title={t('معاينة الموقع', 'Site preview')}
              src={src}
              style={{ width, height: 720, transform: `scale(${scale})`, transformOrigin: isEn ? 'top left' : 'top right' }}
              className="border-0 bg-white"
            />
          </div>
        </div>
      </div>
    </Modal>
  );
}

export const CMS_PAGE_LABELS: Record<string, AdminLabel> = {
  home: { ar: 'الرئيسية', en: 'Home' },
  listings: { ar: 'الإعلانات', en: 'Listings' },
  breeders: { ar: 'المربون', en: 'Breeders' },
  breeds: { ar: 'السلالات والأسعار', en: 'Breeds & prices' },
  services: { ar: 'الخدمات', en: 'Services' },
  pricing: { ar: 'الباقات', en: 'Pricing' },
  commission: { ar: 'العمولة', en: 'Commission' },
  occasions: { ar: 'المناسبات', en: 'Occasions' },
  how: { ar: 'كيف يعمل السوق', en: 'How it works' },
  help: { ar: 'مركز المساعدة', en: 'Help center' },
  about: { ar: 'من نحن', en: 'About' },
  rules: { ar: 'شروط النشر', en: 'Listing rules' },
  privacy: { ar: 'الخصوصية', en: 'Privacy' },
  terms: { ar: 'الشروط والأحكام', en: 'Terms' },
  contact: { ar: 'تواصل معنا', en: 'Contact' },
  weights: { ar: 'حاسبة الأوزان', en: 'Weights calculator' },
  gestation: { ar: 'حاسبة الحمل', en: 'Gestation calculator' },
  feast: { ar: 'حاسبة الولائم', en: 'Feast calculator' },
  transport: { ar: 'حاسبة النقل', en: 'Transport calculator' },
  feed: { ar: 'مخطط الأعلاف', en: 'Feed planner' },
};

export function docLabel(key: CmsDocKey): AdminLabel {
  const label = (CMS_DOC_LABELS as Record<string, AdminLabel | undefined>)[key];
  return label || { ar: key, en: key };
}
