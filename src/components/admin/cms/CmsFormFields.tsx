import { useEffect, useId, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Copy,
  GripVertical,
  ImagePlus,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { BuiltinAsset } from '../../../lib/cms/assets';
import { contrastRatio, HEX_RE } from '../../../lib/cms/color';
import {
  CMS_LINK_ACTION_LABELS,
  CMS_LINK_ACTIONS,
  CMS_ROUTE_REGISTRY,
  validateLinkTarget,
  type LinkPolicy,
} from '../../../lib/cms/links';
import { inlinesToMarkup, parseInlineMarkup } from '../../../lib/cms/richtext';
import type {
  Bilingual,
  BilingualBlocks,
  BilingualList,
  CmsValidationIssue,
  DeviceVisibility,
  FocalPoint,
  RichBlock,
  RichInline,
} from '../../../lib/cms/types';
import {
  CmsButton,
  ConfirmDialog,
  FieldShell,
  INPUT_CLASS,
  InlineAlert,
  StatusBadge,
  TEXTAREA_CLASS,
  isoToRiyadhLocal,
  riyadhLocalToIso,
  useAdminT,
  type AdminLabel,
} from './adminCmsUi';
import { MediaPickerDialog, MediaThumb, useImageRefInfo, type ImageRecommendation, type MediaFolder } from './CmsMediaLibrary';
import { deepClone, issuesAt, newLocalId, pathToString, type FormPath } from './formPath';

/* ------------------------------------------------------------------ Schema */

export interface CatalogOption {
  value: string;
  label: string;
}

export interface FormEnv {
  isEn: boolean;
  issues: CmsValidationIssue[];
  root: unknown;
  readOnly: boolean;
  options: {
    categories: CatalogOption[];
    breeds: CatalogOption[];
    listings: CatalogOption[];
    breeders: CatalogOption[];
  };
}

/* Field specs address arbitrary document shapes; values are validated server-side on save. */
type Parent = any;
type Item = any;

interface Base {
  label?: AdminLabel;
  help?: AdminLabel;
}

export type FieldSpec =
  | (Base & { kind: 'text'; key: string; label: AdminLabel; max?: number; dir?: 'ltr' | 'rtl'; placeholder?: string; inputType?: 'text' | 'email' | 'tel'; readOnlyWhen?: (parent: Parent) => boolean })
  | (Base & {
      kind: 'bi';
      key: string;
      label: AdminLabel;
      max?: number;
      multiline?: boolean;
      rows?: number;
      required?: boolean;
      builtin?: (parent: Parent, env: FormEnv) => Bilingual | undefined;
    })
  | (Base & { kind: 'biList'; key: string; label: AdminLabel; maxItems?: number })
  | (Base & {
      kind: 'toggle';
      key: string;
      label: AdminLabel;
      lockedWhen?: (parent: Parent) => boolean;
      lockedReason?: AdminLabel;
    })
  | (Base & {
      kind: 'select';
      key: string;
      label: AdminLabel;
      options: Array<{ value: string; label: AdminLabel }> | ((parent: Parent, env: FormEnv) => Array<{ value: string; label: AdminLabel }>);
    })
  | (Base & { kind: 'number'; key: string; label: AdminLabel; min: number; max: number; step?: number; unit?: AdminLabel })
  | (Base & {
      kind: 'color';
      key: string;
      label: AdminLabel;
      allowEmpty?: boolean;
      contrastAgainst?: (parent: Parent, env: FormEnv) => string | null;
      minContrast?: number;
      approved?: string;
    })
  | (Base & { kind: 'datetime'; key: string; label: AdminLabel })
  | (Base & { kind: 'date'; key: string; label: AdminLabel })
  | (Base & { kind: 'focalSet'; key: string; label: AdminLabel; imagesKey: string })
  | (Base & { kind: 'link'; key: string; label: AdminLabel; policy: 'internal' | 'plain' | 'any'; allowEmpty?: boolean })
  | (Base & {
      kind: 'image';
      key: string;
      label: AdminLabel;
      folder: MediaFolder;
      recommend?: ImageRecommendation;
      builtinGroups?: Array<BuiltinAsset['group']>;
      allowEmpty?: boolean;
      emptyLabel?: AdminLabel;
    })
  | (Base & {
      kind: 'imageSet';
      key: string;
      label: AdminLabel;
      folder: MediaFolder;
      recommend: { desktop: ImageRecommendation; tablet: ImageRecommendation; mobile: ImageRecommendation };
      builtinGroups?: Array<BuiltinAsset['group']>;
      optionalDesktop?: boolean;
    })
  | (Base & { kind: 'focal'; key: string; label: AdminLabel; imageFrom?: (parent: Parent) => string })
  | (Base & { kind: 'devices'; key: string; label: AdminLabel })
  | (Base & { kind: 'pageScope'; key: string; label: AdminLabel; options: Array<{ value: string; label: AdminLabel }>; allowAll?: boolean })
  | (Base & {
      kind: 'multiSelect';
      key: string;
      label: AdminLabel;
      options: (env: FormEnv) => CatalogOption[];
      max?: number;
    })
  | (Base & { kind: 'checkboxes'; key: string; label: AdminLabel; options: Array<{ value: string; label: AdminLabel }> })
  | (Base & { kind: 'blocks'; key: string; label: AdminLabel })
  | (Base & { kind: 'group'; key?: string; fields: FieldSpec[]; columns?: 1 | 2; collapsible?: boolean; defaultOpen?: boolean })
  | (Base & {
      kind: 'list';
      key: string;
      label: AdminLabel;
      item: FieldSpec[];
      itemTitle: (item: Item, index: number, env: FormEnv) => string;
      itemBadges?: (item: Item, env: FormEnv) => ReactNode;
      newItem?: () => Item;
      addOptions?: Array<{ label: AdminLabel; create: () => Item }>;
      addLabel?: AdminLabel;
      idPrefix?: string;
      max?: number;
      min?: number;
      archivable?: boolean;
      fixed?: boolean;
      removable?: (item: Item) => boolean;
      duplicable?: boolean;
    })
  | (Base & {
      kind: 'record';
      key: string;
      entries: (env: FormEnv, value: Record<string, Item>) => Array<{ key: string; label: string; hint?: string }>;
      item: FieldSpec[] | ((entryKey: string) => FieldSpec[]);
      defaultEntry?: (key: string) => Item;
      entryBadges?: (item: Item, key: string) => ReactNode;
      searchable?: boolean;
    })
  | { kind: 'when'; test: (parent: Parent, env: FormEnv) => boolean; fields: FieldSpec[] }
  | { kind: 'note'; text: AdminLabel; tone?: 'info' | 'warning' }
  | { kind: 'custom'; render: (props: { parent: Parent; onChange: (next: Parent) => void; path: FormPath; env: FormEnv }) => ReactNode };

/* ---------------------------------------------------------------- Renderer */

export function FieldList({
  fields,
  parent,
  onChange,
  path,
  env,
}: {
  fields: FieldSpec[];
  parent: Parent;
  onChange: (next: Parent) => void;
  path: FormPath;
  env: FormEnv;
}) {
  return (
    <div className="space-y-4">
      {fields.map((spec, i) => (
        <FieldNode key={'key' in spec && spec.key ? spec.key : `${spec.kind}-${i}`} spec={spec} parent={parent} onChange={onChange} path={path} env={env} />
      ))}
    </div>
  );
}

function FieldNode({
  spec,
  parent,
  onChange,
  path,
  env,
}: {
  spec: FieldSpec;
  parent: Parent;
  onChange: (next: Parent) => void;
  path: FormPath;
  env: FormEnv;
}) {
  const { l } = useAdminT();

  if (spec.kind === 'when') {
    return spec.test(parent, env) ? <FieldList fields={spec.fields} parent={parent} onChange={onChange} path={path} env={env} /> : null;
  }
  if (spec.kind === 'note') {
    return <InlineAlert tone={spec.tone === 'warning' ? 'warning' : 'info'}>{l(spec.text)}</InlineAlert>;
  }
  if (spec.kind === 'custom') {
    return <>{spec.render({ parent, onChange, path, env })}</>;
  }
  if (spec.kind === 'group' && !spec.key) {
    return <GroupFrame spec={spec}>{groupBody(spec, parent, onChange, path, env)}</GroupFrame>;
  }

  const key = (spec as { key: string }).key;
  const childPath = [...path, key];
  const control = renderKeyedField(spec, parent, onChange, childPath, env, l);
  return control ? <div data-cms-field={pathToString(childPath)}>{control}</div> : null;
}

function renderKeyedField(
  spec: FieldSpec,
  parent: Parent,
  onChange: (next: Parent) => void,
  childPath: FormPath,
  env: FormEnv,
  l: (label?: AdminLabel | null) => string
): ReactNode {
  const key = (spec as { key: string }).key;
  const value = parent?.[key];
  const set = (next: unknown) => onChange({ ...(parent || {}), [key]: next });
  const issues = issuesAt(env.issues, childPath);

  switch (spec.kind) {
    case 'group':
      return <GroupFrame spec={spec}>{groupBody(spec, value, set, childPath, env)}</GroupFrame>;
    case 'text':
      return <TextField spec={spec} value={typeof value === 'string' ? value : ''} onChange={set} issues={issues} env={env} parent={parent} />;
    case 'bi':
      return <BilingualField spec={spec} value={value} onChange={set} issues={issues} env={env} parent={parent} />;
    case 'biList':
      return <BilingualListField spec={spec} value={value} onChange={set} issues={issues} env={env} />;
    case 'toggle':
      return <ToggleField spec={spec} value={Boolean(value)} onChange={set} issues={issues} env={env} parent={parent} />;
    case 'select':
      return <SelectField spec={spec} value={String(value ?? '')} onChange={set} issues={issues} env={env} parent={parent} />;
    case 'number':
      return <NumberField spec={spec} value={Number(value ?? spec.min)} onChange={set} issues={issues} env={env} />;
    case 'color':
      return <ColorField spec={spec} value={typeof value === 'string' ? value : ''} onChange={set} issues={issues} env={env} parent={parent} />;
    case 'datetime':
      return <DateTimeField spec={spec} value={typeof value === 'string' ? value : null} onChange={set} issues={issues} env={env} />;
    case 'date':
      return <DateField spec={spec} value={typeof value === 'string' ? value : ''} onChange={set} issues={issues} env={env} />;
    case 'focalSet':
      return (
        <fieldset className="space-y-3 rounded-lg border border-[#E3E8E4] px-3.5 pb-3.5 pt-2 dark:border-[var(--color-border)]">
          <legend className="px-1 text-[12.5px] font-bold text-[#103D35] dark:text-[var(--color-ink)]">{l(spec.label)}</legend>
          {(['desktop', 'tablet', 'mobile'] as const).map((device) => {
            const images = (parent?.[spec.imagesKey] || {}) as Record<string, string>;
            const imageRef = device === 'desktop' ? images.desktop : images[device] || images.desktop;
            const labels = { desktop: { ar: 'سطح المكتب', en: 'Desktop' }, tablet: { ar: 'الجهاز اللوحي', en: 'Tablet' }, mobile: { ar: 'الجوال', en: 'Mobile' } };
            return (
              <FocalField
                key={device}
                spec={{ kind: 'focal', key: device, label: labels[device], help: device === 'desktop' ? spec.help : undefined, imageFrom: () => imageRef || '' }}
                value={value?.[device]}
                onChange={(next) => set({ ...(value || {}), [device]: next })}
                issues={issuesAt(env.issues, [...childPath, device])}
                env={env}
                parent={parent}
              />
            );
          })}
        </fieldset>
      );
    case 'link':
      return <LinkField spec={spec} value={typeof value === 'string' ? value : ''} onChange={set} issues={issues} env={env} />;
    case 'image':
      return <ImageField spec={spec} value={typeof value === 'string' ? value : ''} onChange={set} issues={issues} env={env} />;
    case 'imageSet':
      return <ImageSetField spec={spec} value={value} onChange={set} path={childPath} env={env} />;
    case 'focal':
      return <FocalField spec={spec} value={value} onChange={set} issues={issues} env={env} parent={parent} />;
    case 'devices':
      return <DevicesField spec={spec} value={value} onChange={set} issues={issues} env={env} />;
    case 'pageScope':
      return <PageScopeField spec={spec} value={value} onChange={set} issues={issues} env={env} />;
    case 'multiSelect':
      return <MultiSelectField spec={spec} value={Array.isArray(value) ? value : []} onChange={set} issues={issues} env={env} />;
    case 'checkboxes':
      return <CheckboxesField spec={spec} value={Array.isArray(value) ? value : []} onChange={set} issues={issues} env={env} />;
    case 'blocks':
      return <BlocksField spec={spec} value={value} onChange={set} path={childPath} env={env} />;
    case 'list':
      return <ListField spec={spec} value={Array.isArray(value) ? value : []} onChange={set} path={childPath} env={env} />;
    case 'record':
      return <RecordField spec={spec} value={value && typeof value === 'object' ? value : {}} onChange={set} path={childPath} env={env} />;
    default:
      return null;
  }
}

function groupBody(
  spec: Extract<FieldSpec, { kind: 'group' }>,
  parent: Parent,
  onChange: (next: Parent) => void,
  path: FormPath,
  env: FormEnv
) {
  if (spec.columns === 2) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {spec.fields.map((child, i) => (
          <FieldNode key={'key' in child && child.key ? child.key : `${child.kind}-${i}`} spec={child} parent={parent} onChange={onChange} path={path} env={env} />
        ))}
      </div>
    );
  }
  return <FieldList fields={spec.fields} parent={parent} onChange={onChange} path={path} env={env} />;
}

function GroupFrame({ spec, children }: { spec: Extract<FieldSpec, { kind: 'group' }>; children: ReactNode }) {
  const { l } = useAdminT();
  if (!spec.label) return <>{children}</>;
  if (spec.collapsible) {
    return (
      <details open={spec.defaultOpen} className="group rounded-lg border border-[#E3E8E4] bg-[#FBFCFB] dark:bg-transparent dark:border-[var(--color-border)]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-[13px] font-bold text-[#192B26] dark:text-[var(--color-ink)] [&::-webkit-details-marker]:hidden">
          <span>{l(spec.label)}</span>
          <ChevronDown size={15} className="transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-3 border-t border-[#E3E8E4] px-3.5 py-3 dark:border-[var(--color-border)]">
          {spec.help && <p className="text-[11.5px] text-[#64716B]">{l(spec.help)}</p>}
          {children}
        </div>
      </details>
    );
  }
  return (
    <fieldset className="space-y-3 rounded-lg border border-[#E3E8E4] px-3.5 pb-3.5 pt-2 dark:border-[var(--color-border)]">
      <legend className="px-1 text-[12.5px] font-bold text-[#103D35] dark:text-[var(--color-ink)]">{l(spec.label)}</legend>
      {spec.help && <p className="text-[11.5px] text-[#64716B]">{l(spec.help)}</p>}
      {children}
    </fieldset>
  );
}

/* ------------------------------------------------------------ Basic fields */

function TextField({
  spec,
  value,
  onChange,
  issues,
  env,
  parent,
}: {
  spec: Extract<FieldSpec, { kind: 'text' }>;
  value: string;
  onChange: (v: string) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
  parent: Parent;
}) {
  const id = useId();
  const { l } = useAdminT();
  const readOnly = env.readOnly || Boolean(spec.readOnlyWhen?.(parent));
  return (
    <FieldShell label={l(spec.label)} help={l(spec.help)} issues={issues} htmlFor={id} counter={spec.max ? `${value.length}/${spec.max}` : undefined}>
      <input
        id={id}
        type={spec.inputType || 'text'}
        dir={spec.dir}
        className={INPUT_CLASS}
        value={value}
        maxLength={spec.max}
        placeholder={spec.placeholder}
        disabled={readOnly}
        aria-invalid={issues.some((i) => i.severity === 'error') || undefined}
        onChange={(e) => onChange(e.target.value)}
      />
    </FieldShell>
  );
}

function BilingualField({
  spec,
  value,
  onChange,
  issues,
  env,
  parent,
}: {
  spec: Extract<FieldSpec, { kind: 'bi' }>;
  value: Bilingual | undefined;
  onChange: (v: Bilingual) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
  parent: Parent;
}) {
  const idAr = useId();
  const idEn = useId();
  const { l, t } = useAdminT();
  const current: Bilingual = { ar: value?.ar ?? '', en: value?.en ?? '' };
  const builtin = spec.builtin?.(parent, env);
  const invalid = issues.some((i) => i.severity === 'error') || undefined;
  const renderInput = (lang: 'ar' | 'en', id: string) => {
    const common = {
      id,
      dir: lang === 'ar' ? ('rtl' as const) : ('ltr' as const),
      lang,
      maxLength: spec.max,
      value: current[lang],
      placeholder: builtin?.[lang] || '',
      disabled: env.readOnly,
      'aria-invalid': invalid,
    };
    return spec.multiline ? (
      <textarea {...common} rows={spec.rows || 3} className={TEXTAREA_CLASS} onChange={(e) => onChange({ ...current, [lang]: e.target.value })} />
    ) : (
      <input {...common} className={INPUT_CLASS} onChange={(e) => onChange({ ...current, [lang]: e.target.value })} />
    );
  };
  return (
    <FieldShell label={l(spec.label)} help={l(spec.help)} issues={issues} required={spec.required}>
      <div className="grid gap-2 md:grid-cols-2">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[#64716B]">
            <label htmlFor={idAr}>{t('العربية', 'Arabic')}</label>
            {spec.max && <span className="tabular-nums">{current.ar.length}/{spec.max}</span>}
          </div>
          {renderInput('ar', idAr)}
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[#64716B]">
            <label htmlFor={idEn}>{t('الإنجليزية', 'English')}</label>
            {spec.max && <span className="tabular-nums">{current.en.length}/{spec.max}</span>}
          </div>
          {renderInput('en', idEn)}
        </div>
      </div>
      {builtin && (builtin.ar || builtin.en) && !current.ar && !current.en && (
        <p className="text-[11px] text-[#64716B]">
          {t('الحقل فارغ: سيظهر النص المعتمد الحالي (المعروض باهتاً).', 'Empty: the approved built-in copy (shown faded) is used.')}
        </p>
      )}
    </FieldShell>
  );
}

function BilingualListField({
  spec,
  value,
  onChange,
  issues,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'biList' }>;
  value: BilingualList | undefined;
  onChange: (v: BilingualList) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
}) {
  const { l, t } = useAdminT();
  const idAr = useId();
  const idEn = useId();
  const current: BilingualList = { ar: value?.ar ?? [], en: value?.en ?? [] };
  const toLines = (list: string[]) => list.join('\n');
  const fromLines = (text: string) =>
    text
      .split('\n')
      .map((line) => line.replace(/\s+$/g, ''))
      .filter((line, i, arr) => line.trim() || i < arr.length - 1)
      .slice(0, spec.maxItems || 30);
  return (
    <FieldShell
      label={l(spec.label)}
      help={l(spec.help) || t('سطر لكل عنصر.', 'One item per line.')}
      issues={issues}
    >
      <div className="grid gap-2 md:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={idAr} className="text-[11px] text-[#64716B]">
            {t('العربية', 'Arabic')} ({current.ar.filter(Boolean).length})
          </label>
          <textarea
            id={idAr}
            dir="rtl"
            className={TEXTAREA_CLASS}
            rows={Math.min(10, Math.max(3, current.ar.length + 1))}
            value={toLines(current.ar)}
            disabled={env.readOnly}
            onChange={(e) => onChange({ ...current, ar: fromLines(e.target.value) })}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={idEn} className="text-[11px] text-[#64716B]">
            {t('الإنجليزية', 'English')} ({current.en.filter(Boolean).length})
          </label>
          <textarea
            id={idEn}
            dir="ltr"
            className={TEXTAREA_CLASS}
            rows={Math.min(10, Math.max(3, current.en.length + 1))}
            value={toLines(current.en)}
            disabled={env.readOnly}
            onChange={(e) => onChange({ ...current, en: fromLines(e.target.value) })}
          />
        </div>
      </div>
    </FieldShell>
  );
}

function ToggleField({
  spec,
  value,
  onChange,
  issues,
  env,
  parent,
}: {
  spec: Extract<FieldSpec, { kind: 'toggle' }>;
  value: boolean;
  onChange: (v: boolean) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
  parent: Parent;
}) {
  const { l } = useAdminT();
  const locked = Boolean(spec.lockedWhen?.(parent));
  return (
    <FieldShell issues={issues} help={locked ? l(spec.lockedReason) : l(spec.help)}>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        disabled={env.readOnly || locked}
        onClick={() => onChange(!value)}
        className="inline-flex cursor-pointer items-center gap-2.5 text-[12.5px] font-semibold text-[#192B26] disabled:cursor-not-allowed disabled:opacity-60 dark:text-[var(--color-ink)]"
      >
        <span
          aria-hidden="true"
          className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${value ? 'bg-[#176B53]' : 'bg-[#C9D2CC]'}`}
        >
          <span
            className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${value ? 'start-[1.1rem]' : 'start-0.5'}`}
          />
        </span>
        <span>{l(spec.label)}</span>
      </button>
    </FieldShell>
  );
}

function SelectField({
  spec,
  value,
  onChange,
  issues,
  env,
  parent,
}: {
  spec: Extract<FieldSpec, { kind: 'select' }>;
  value: string;
  onChange: (v: string) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
  parent: Parent;
}) {
  const id = useId();
  const { l } = useAdminT();
  const options = typeof spec.options === 'function' ? spec.options(parent, env) : spec.options;
  return (
    <FieldShell label={l(spec.label)} help={l(spec.help)} issues={issues} htmlFor={id}>
      <select id={id} className={INPUT_CLASS} value={value} disabled={env.readOnly} onChange={(e) => onChange(e.target.value)}>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {l(opt.label)}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

function NumberField({
  spec,
  value,
  onChange,
  issues,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'number' }>;
  value: number;
  onChange: (v: number) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
}) {
  const id = useId();
  const { l, t } = useAdminT();
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = (raw: string) => {
    const n = Number(raw);
    if (!Number.isFinite(n)) return setDraft(String(value));
    const clamped = Math.min(spec.max, Math.max(spec.min, n));
    onChange(clamped);
    setDraft(String(clamped));
  };
  return (
    <FieldShell
      label={l(spec.label)}
      help={l(spec.help) || t(`من ${spec.min} إلى ${spec.max}`, `From ${spec.min} to ${spec.max}`)}
      issues={issues}
      htmlFor={id}
    >
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          className={`${INPUT_CLASS} max-w-[160px]`}
          min={spec.min}
          max={spec.max}
          step={spec.step || 1}
          value={draft}
          disabled={env.readOnly}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit((e.target as HTMLInputElement).value);
          }}
        />
        {spec.unit && <span className="text-[12px] text-[#64716B]">{l(spec.unit)}</span>}
      </div>
    </FieldShell>
  );
}

function ColorField({
  spec,
  value,
  onChange,
  issues,
  env,
  parent,
}: {
  spec: Extract<FieldSpec, { kind: 'color' }>;
  value: string;
  onChange: (v: string) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
  parent: Parent;
}) {
  const id = useId();
  const { l, t } = useAdminT();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const valid = !value || HEX_RE.test(value);
  const against = spec.contrastAgainst?.(parent, env) || null;
  const ratio = value && against && HEX_RE.test(value) && HEX_RE.test(against) ? contrastRatio(value, against) : null;
  const min = spec.minContrast ?? 4.5;
  return (
    <FieldShell label={l(spec.label)} help={l(spec.help)} issues={issues} htmlFor={id}>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="color"
          aria-label={l(spec.label)}
          value={HEX_RE.test(value) ? value : '#000000'}
          disabled={env.readOnly}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-9 w-12 cursor-pointer rounded-md border border-[#E3E8E4] bg-white p-0.5"
        />
        <input
          id={id}
          dir="ltr"
          className={`${INPUT_CLASS} max-w-[130px] font-mono`}
          value={text}
          maxLength={7}
          placeholder={spec.allowEmpty ? t('افتراضي', 'Default') : '#RRGGBB'}
          disabled={env.readOnly}
          onChange={(e) => {
            const next = e.target.value.trim();
            setText(next);
            if (!next && spec.allowEmpty) onChange('');
            else if (HEX_RE.test(next)) onChange(next.toUpperCase());
          }}
        />
        {spec.allowEmpty && value && (
          <CmsButton size="sm" variant="ghost" disabled={env.readOnly} onClick={() => onChange('')}>
            {t('مسح', 'Clear')}
          </CmsButton>
        )}
        {spec.approved && value !== spec.approved && (
          <CmsButton size="sm" variant="ghost" icon={<RotateCcw size={12} aria-hidden="true" />} disabled={env.readOnly} onClick={() => onChange(spec.approved!)}>
            {t('اللون المعتمد', 'Approved color')}
          </CmsButton>
        )}
        {ratio !== null && (
          <StatusBadge tone={ratio >= min ? 'published' : 'failed'}>
            {t('التباين', 'Contrast')} {ratio.toFixed(2)}:1 {ratio >= min ? '✓' : '✗'}
          </StatusBadge>
        )}
      </div>
      {!valid && <p className="text-[11.5px] font-semibold text-[#B42318]">{t('صيغة اللون يجب أن تكون #RRGGBB', 'Color must be #RRGGBB')}</p>}
    </FieldShell>
  );
}

function DateTimeField({
  spec,
  value,
  onChange,
  issues,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'datetime' }>;
  value: string | null;
  onChange: (v: string | null) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
}) {
  const id = useId();
  const { l, t } = useAdminT();
  return (
    <FieldShell label={l(spec.label)} help={l(spec.help) || t('بتوقيت الرياض (UTC+3).', 'Riyadh time (UTC+3).')} issues={issues} htmlFor={id}>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="datetime-local"
          dir="ltr"
          className={`${INPUT_CLASS} max-w-[240px]`}
          value={isoToRiyadhLocal(value)}
          disabled={env.readOnly}
          onChange={(e) => onChange(e.target.value ? riyadhLocalToIso(e.target.value) : null)}
        />
        {value && (
          <CmsButton size="sm" variant="ghost" icon={<X size={12} aria-hidden="true" />} disabled={env.readOnly} onClick={() => onChange(null)}>
            {t('بدون', 'None')}
          </CmsButton>
        )}
      </div>
    </FieldShell>
  );
}

function DateField({
  spec,
  value,
  onChange,
  issues,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'date' }>;
  value: string;
  onChange: (v: string) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
}) {
  const id = useId();
  const { l } = useAdminT();
  return (
    <FieldShell label={l(spec.label)} help={l(spec.help)} issues={issues} htmlFor={id}>
      <input
        id={id}
        type="date"
        dir="ltr"
        className={`${INPUT_CLASS} max-w-[200px]`}
        value={value}
        disabled={env.readOnly}
        onChange={(e) => onChange(e.target.value)}
      />
    </FieldShell>
  );
}

/* ------------------------------------------------------------------ Links */

const LINK_POLICIES: Record<'internal' | 'plain' | 'any', LinkPolicy> = {
  internal: { allowExternal: false, allowActions: [] },
  plain: { allowExternal: true, allowActions: [] },
  any: { allowExternal: true, allowActions: 'all' },
};

type LinkMode = 'none' | 'internal' | 'external' | 'action';

function linkModeOf(value: string): LinkMode {
  if (!value) return 'none';
  if (value.startsWith('action:')) return 'action';
  if (value.startsWith('/')) return 'internal';
  return 'external';
}

function splitInternal(value: string): { path: string; extra: string } {
  const match = value.match(/^([^?#]*)(.*)$/);
  return { path: match?.[1] || '/', extra: match?.[2] || '' };
}

export function LinkField({
  spec,
  value,
  onChange,
  issues,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'link' }>;
  value: string;
  onChange: (v: string) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
}) {
  const id = useId();
  const { l, t, isEn } = useAdminT();
  const allowEmpty = spec.allowEmpty ?? true;
  const policy = { ...LINK_POLICIES[spec.policy], allowEmpty };
  const mode = linkModeOf(value);
  const check = validateLinkTarget(value, policy);
  const { path, extra } = splitInternal(value);
  const known = CMS_ROUTE_REGISTRY.some((r) => r.path === path);

  const modes: Array<{ value: LinkMode; label: string }> = [
    ...(allowEmpty ? [{ value: 'none' as const, label: t('بدون رابط', 'No link') }] : []),
    { value: 'internal', label: t('صفحة في الموقع', 'Site page') },
    ...(spec.policy !== 'internal' ? [{ value: 'external' as const, label: t('رابط خارجي (https)', 'External (https)') }] : []),
    ...(spec.policy === 'any' ? [{ value: 'action' as const, label: t('إجراء داخل الموقع', 'Site action') }] : []),
  ];

  const switchMode = (next: LinkMode) => {
    if (next === 'none') onChange('');
    else if (next === 'internal') onChange('/');
    else if (next === 'external') onChange('https://');
    else onChange(`action:${CMS_LINK_ACTIONS[0]}`);
  };

  return (
    <FieldShell
      label={l(spec.label)}
      help={l(spec.help)}
      issues={[...issues, ...(!check.ok && !issues.length ? [{ path: '', message: check.error, severity: 'error' as const }] : [])]}
      htmlFor={id}
    >
      <div className="grid gap-2 md:grid-cols-[180px_1fr]">
        <select
          id={id}
          className={INPUT_CLASS}
          value={mode}
          disabled={env.readOnly}
          onChange={(e) => switchMode(e.target.value as LinkMode)}
          aria-label={t('نوع الوجهة', 'Destination type')}
        >
          {modes.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
        {mode === 'internal' && (
          <div className="grid gap-2 sm:grid-cols-[1fr_160px]">
            <select
              className={INPUT_CLASS}
              value={known ? path : '__custom'}
              disabled={env.readOnly}
              aria-label={t('الصفحة', 'Page')}
              onChange={(e) => onChange(e.target.value === '__custom' ? path : `${e.target.value}${extra}`)}
            >
              {CMS_ROUTE_REGISTRY.map((r) => (
                <option key={r.path} value={r.path}>
                  {isEn ? r.labelEn : r.labelAr} — {r.path}
                </option>
              ))}
              {!known && <option value="__custom">{path}</option>}
            </select>
            <input
              dir="ltr"
              className={`${INPUT_CLASS} font-mono text-[12px]`}
              value={extra}
              placeholder="?category=… / #…"
              disabled={env.readOnly}
              aria-label={t('معاملات إضافية (اختياري)', 'Extra query or anchor (optional)')}
              onChange={(e) => onChange(`${path}${e.target.value.trim()}`)}
            />
          </div>
        )}
        {mode === 'external' && (
          <input
            dir="ltr"
            className={`${INPUT_CLASS} font-mono text-[12px]`}
            value={value}
            disabled={env.readOnly}
            aria-label={t('الرابط الخارجي', 'External URL')}
            onChange={(e) => onChange(e.target.value.trim())}
          />
        )}
        {mode === 'action' && (
          <select
            className={INPUT_CLASS}
            value={value.slice(7)}
            disabled={env.readOnly}
            aria-label={t('الإجراء', 'Action')}
            onChange={(e) => onChange(`action:${e.target.value}`)}
          >
            {CMS_LINK_ACTIONS.map((a) => (
              <option key={a} value={a}>
                {isEn ? CMS_LINK_ACTION_LABELS[a].en : CMS_LINK_ACTION_LABELS[a].ar}
              </option>
            ))}
          </select>
        )}
      </div>
    </FieldShell>
  );
}

/* ------------------------------------------------------------------ Images */

function ImageField({
  spec,
  value,
  onChange,
  issues,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'image' }>;
  value: string;
  onChange: (v: string) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
}) {
  const { l, t } = useAdminT();
  const [open, setOpen] = useState(false);
  const info = useImageRefInfo(value);
  const recommendHelp = spec.recommend
    ? t(`المقاس الموصى به ${spec.recommend.width}×${spec.recommend.height}`, `Recommended ${spec.recommend.width}×${spec.recommend.height}`)
    : '';
  return (
    <FieldShell label={l(spec.label)} help={[l(spec.help), recommendHelp].filter(Boolean).join(' · ')} issues={issues}>
      <div className="flex flex-wrap items-center gap-3">
        <MediaThumb refValue={value} className="h-16 w-28" />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate text-[12px] text-[#192B26] dark:text-[var(--color-ink)]">
            {value ? info.label : l(spec.emptyLabel) || t('الصورة المعتمدة الافتراضية', 'Approved default image')}
          </p>
          {info.width > 0 && (
            <p className="text-[11px] tabular-nums text-[#64716B]">
              {info.width}×{info.height}
              {info.archived ? ` · ${t('مؤرشفة', 'archived')}` : ''}
            </p>
          )}
          {info.kind === 'missing' && value && (
            <p className="text-[11px] font-semibold text-[#B54708]">{t('الصورة غير موجودة في المكتبة المحملة', 'Image not found in the loaded library')}</p>
          )}
        </div>
        <div className="flex gap-2">
          <CmsButton size="sm" icon={<ImagePlus size={13} aria-hidden="true" />} disabled={env.readOnly} onClick={() => setOpen(true)}>
            {value ? t('تغيير', 'Change') : t('اختيار صورة', 'Choose')}
          </CmsButton>
          {value && (spec.allowEmpty ?? true) && (
            <CmsButton size="sm" variant="ghost" disabled={env.readOnly} onClick={() => onChange('')}>
              {t('الافتراضي', 'Use default')}
            </CmsButton>
          )}
        </div>
      </div>
      <MediaPickerDialog
        open={open}
        onClose={() => setOpen(false)}
        onPick={onChange}
        folder={spec.folder}
        recommend={spec.recommend}
        builtinGroups={spec.builtinGroups}
      />
    </FieldShell>
  );
}

function ImageSetField({
  spec,
  value,
  onChange,
  path,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'imageSet' }>;
  value: Record<string, string> | undefined;
  onChange: (v: Record<string, string>) => void;
  path: FormPath;
  env: FormEnv;
}) {
  const { l, t } = useAdminT();
  const current = value || {};
  const slots: Array<{ key: string; label: AdminLabel; recommend: ImageRecommendation }> = [
    { key: 'desktop', label: { ar: 'سطح المكتب — الوضع الفاتح', en: 'Desktop — light' }, recommend: spec.recommend.desktop },
    { key: 'tablet', label: { ar: 'الجهاز اللوحي — الوضع الفاتح', en: 'Tablet — light' }, recommend: spec.recommend.tablet },
    { key: 'mobile', label: { ar: 'الجوال — الوضع الفاتح', en: 'Mobile — light' }, recommend: spec.recommend.mobile },
    { key: 'desktopDark', label: { ar: 'سطح المكتب — الوضع الداكن', en: 'Desktop — dark' }, recommend: spec.recommend.desktop },
    { key: 'tabletDark', label: { ar: 'الجهاز اللوحي — الوضع الداكن', en: 'Tablet — dark' }, recommend: spec.recommend.tablet },
    { key: 'mobileDark', label: { ar: 'الجوال — الوضع الداكن', en: 'Mobile — dark' }, recommend: spec.recommend.mobile },
  ];
  return (
    <fieldset className="space-y-3 rounded-lg border border-[#E3E8E4] px-3.5 pb-3.5 pt-2 dark:border-[var(--color-border)]">
      <legend className="px-1 text-[12.5px] font-bold text-[#103D35] dark:text-[var(--color-ink)]">{l(spec.label)}</legend>
      <p className="text-[11.5px] text-[#64716B]">
        {l(spec.help) ||
          t(
            'الأجهزة غير المحددة تستخدم صورة سطح المكتب، والوضع الداكن يستخدم الفاتح عند عدم تحديده.',
            'Unset devices fall back to the desktop image; dark mode falls back to light.'
          )}
      </p>
      <div className="grid gap-3 lg:grid-cols-2">
        {slots.map((slot) => (
          <div key={slot.key} data-cms-field={pathToString([...path, slot.key])}>
          <ImageField
            spec={{
              kind: 'image',
              key: slot.key,
              label: slot.label,
              folder: spec.folder,
              recommend: slot.recommend,
              builtinGroups: spec.builtinGroups,
              allowEmpty: slot.key !== 'desktop' || Boolean(spec.optionalDesktop),
              emptyLabel:
                slot.key === 'desktop'
                  ? { ar: 'لم تُحدد', en: 'Not set' }
                  : { ar: 'يستخدم صورة الاحتياط', en: 'Uses the fallback image' },
            }}
            value={current[slot.key] || ''}
            onChange={(next) => onChange({ ...current, [slot.key]: next })}
            issues={issuesAt(env.issues, [...path, slot.key])}
            env={env}
          />
          </div>
        ))}
      </div>
    </fieldset>
  );
}

function FocalField({
  spec,
  value,
  onChange,
  issues,
  env,
  parent,
}: {
  spec: Extract<FieldSpec, { kind: 'focal' }>;
  value: FocalPoint | undefined;
  onChange: (v: FocalPoint) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
  parent: Parent;
}) {
  const { l, t } = useAdminT();
  const point = { x: value?.x ?? 50, y: value?.y ?? 50 };
  const info = useImageRefInfo(spec.imageFrom?.(parent) || '');
  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 5 : 1;
    const map: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const delta = map[e.key];
    if (!delta || env.readOnly) return;
    e.preventDefault();
    onChange({ x: clamp(point.x + delta[0]), y: clamp(point.y + delta[1]) });
  };
  return (
    <FieldShell
      label={l(spec.label)}
      help={l(spec.help) || t('انقر على الصورة لتحديد أهم جزء يجب أن يبقى ظاهراً عند القص، أو استخدم الأسهم.', 'Click the image to mark the part that must stay visible when cropped, or use the arrow keys.')}
      issues={issues}
    >
      <div className="flex flex-wrap items-start gap-3">
        <div
          role="slider"
          tabIndex={env.readOnly ? -1 : 0}
          aria-label={l(spec.label)}
          aria-valuetext={`${point.x}% ${point.y}%`}
          onKeyDown={onKey}
          onClick={(e) => {
            if (env.readOnly) return;
            const rect = e.currentTarget.getBoundingClientRect();
            onChange({ x: clamp(((e.clientX - rect.left) / rect.width) * 100), y: clamp(((e.clientY - rect.top) / rect.height) * 100) });
          }}
          className="relative h-28 w-48 cursor-crosshair overflow-hidden rounded-md border border-[#E3E8E4] bg-[#F7F8F6] focus-visible:outline-2 focus-visible:outline-[#C4A16B]"
        >
          {info.src && <img src={info.src} alt="" className="h-full w-full object-cover" draggable={false} />}
          <span
            aria-hidden="true"
            className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#C4A16B] shadow"
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(['x', 'y'] as const).map((axis) => (
            <label key={axis} className="space-y-1 text-[11px] text-[#64716B]">
              <span>{axis === 'x' ? t('أفقي %', 'Horizontal %') : t('رأسي %', 'Vertical %')}</span>
              <input
                type="number"
                min={0}
                max={100}
                className={`${INPUT_CLASS} w-24`}
                value={point[axis]}
                disabled={env.readOnly}
                onChange={(e) => onChange({ ...point, [axis]: clamp(Number(e.target.value) || 0) })}
              />
            </label>
          ))}
        </div>
      </div>
    </FieldShell>
  );
}

/* ------------------------------------------------------------- Scopes */

function DevicesField({
  spec,
  value,
  onChange,
  issues,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'devices' }>;
  value: DeviceVisibility | undefined;
  onChange: (v: DeviceVisibility) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
}) {
  const { l, t } = useAdminT();
  const current: DeviceVisibility = { mobile: value?.mobile ?? true, tablet: value?.tablet ?? true, desktop: value?.desktop ?? true };
  const labels: Record<keyof DeviceVisibility, string> = {
    mobile: t('الجوال', 'Mobile'),
    tablet: t('الجهاز اللوحي', 'Tablet'),
    desktop: t('سطح المكتب', 'Desktop'),
  };
  return (
    <FieldShell label={l(spec.label)} help={l(spec.help)} issues={issues}>
      <div className="flex flex-wrap gap-3">
        {(Object.keys(labels) as Array<keyof DeviceVisibility>).map((d) => (
          <label key={d} className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px]">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#176B53]"
              checked={current[d]}
              disabled={env.readOnly}
              onChange={(e) => onChange({ ...current, [d]: e.target.checked })}
            />
            {labels[d]}
          </label>
        ))}
      </div>
    </FieldShell>
  );
}

function PageScopeField({
  spec,
  value,
  onChange,
  issues,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'pageScope' }>;
  value: 'all' | string[] | undefined;
  onChange: (v: 'all' | string[]) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
}) {
  const { l, t } = useAdminT();
  const all = value === 'all' || value === undefined;
  const selected = Array.isArray(value) ? value : [];
  return (
    <FieldShell label={l(spec.label)} help={l(spec.help)} issues={issues}>
      {spec.allowAll !== false && (
        <div className="flex flex-wrap gap-3 text-[12.5px]">
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input type="radio" className="accent-[#176B53]" checked={all} disabled={env.readOnly} onChange={() => onChange('all')} />
            {t('كل الصفحات', 'All pages')}
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input type="radio" className="accent-[#176B53]" checked={!all} disabled={env.readOnly} onChange={() => onChange(['home'])} />
            {t('صفحات محددة', 'Specific pages')}
          </label>
        </div>
      )}
      {(!all || spec.allowAll === false) && (
        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
          {spec.options.map((opt) => (
            <label key={opt.value} className="inline-flex cursor-pointer items-center gap-1.5 text-[12px]">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#176B53]"
                checked={selected.includes(opt.value)}
                disabled={env.readOnly}
                onChange={(e) =>
                  onChange(e.target.checked ? [...selected, opt.value] : selected.filter((v) => v !== opt.value))
                }
              />
              {l(opt.label)}
            </label>
          ))}
        </div>
      )}
    </FieldShell>
  );
}

function CheckboxesField({
  spec,
  value,
  onChange,
  issues,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'checkboxes' }>;
  value: string[];
  onChange: (v: string[]) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
}) {
  const { l } = useAdminT();
  return (
    <FieldShell label={l(spec.label)} help={l(spec.help)} issues={issues}>
      <div className="flex flex-wrap gap-3">
        {spec.options.map((opt) => (
          <label key={opt.value} className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px]">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#176B53]"
              checked={value.includes(opt.value)}
              disabled={env.readOnly}
              onChange={(e) => onChange(e.target.checked ? [...value, opt.value] : value.filter((v) => v !== opt.value))}
            />
            {l(opt.label)}
          </label>
        ))}
      </div>
    </FieldShell>
  );
}

function MultiSelectField({
  spec,
  value,
  onChange,
  issues,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'multiSelect' }>;
  value: string[];
  onChange: (v: string[]) => void;
  issues: CmsValidationIssue[];
  env: FormEnv;
}) {
  const { l, t } = useAdminT();
  const id = useId();
  const options = spec.options(env);
  const labelOf = (v: string) => options.find((o) => o.value === v)?.label || v;
  const remaining = options.filter((o) => !value.includes(o.value));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length) return;
    const next = value.slice();
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };
  return (
    <FieldShell
      label={l(spec.label)}
      help={l(spec.help) || t('اتركها فارغة لاستخدام الاختيار التلقائي. الترتيب هنا هو ترتيب العرض.', 'Leave empty for automatic selection. Order here is display order.')}
      issues={issues}
      htmlFor={id}
    >
      {value.length > 0 && (
        <ol className="space-y-1">
          {value.map((v, i) => (
            <li key={v} className="flex items-center justify-between gap-2 rounded-md border border-[#E3E8E4] bg-white px-2.5 py-1.5 text-[12.5px] dark:bg-transparent dark:border-[var(--color-border)]">
              <span className="truncate">
                {i + 1}. {labelOf(v)}
              </span>
              <span className="flex shrink-0 gap-1">
                <IconBtn label={t('تحريك لأعلى', 'Move up')} disabled={env.readOnly || i === 0} onClick={() => move(i, i - 1)}>
                  <ArrowUp size={13} />
                </IconBtn>
                <IconBtn label={t('تحريك لأسفل', 'Move down')} disabled={env.readOnly || i === value.length - 1} onClick={() => move(i, i + 1)}>
                  <ArrowDown size={13} />
                </IconBtn>
                <IconBtn label={t('إزالة', 'Remove')} disabled={env.readOnly} onClick={() => onChange(value.filter((x) => x !== v))}>
                  <X size={13} />
                </IconBtn>
              </span>
            </li>
          ))}
        </ol>
      )}
      {(!spec.max || value.length < spec.max) && remaining.length > 0 && (
        <select
          id={id}
          className={INPUT_CLASS}
          value=""
          disabled={env.readOnly}
          onChange={(e) => e.target.value && onChange([...value, e.target.value])}
        >
          <option value="">{t('+ إضافة…', '+ Add…')}</option>
          {remaining.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}

function IconBtn({
  label,
  onClick,
  disabled,
  children,
  tone = 'default',
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  tone?: 'default' | 'danger';
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E3E8E4] bg-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#C4A16B] dark:bg-transparent dark:border-[var(--color-border)] ${
        tone === 'danger' ? 'text-[#B42318] hover:bg-[#FEF3F2]' : 'text-[#192B26] hover:bg-[#F7F8F6] dark:text-[var(--color-ink)]'
      }`}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------- Lists */

function ListField({
  spec,
  value,
  onChange,
  path,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'list' }>;
  value: Item[];
  onChange: (v: Item[]) => void;
  path: FormPath;
  env: FormEnv;
}) {
  const { l, t } = useAdminT();
  const [open, setOpen] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    if (value.length <= 2) initial[0] = true;
    return initial;
  });
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [pendingRemove, setPendingRemove] = useState<number | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const listKey = pathToString(path);
  const listIssues = env.issues.filter((i) => i.path === listKey);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length || from === to) return;
    const next = value.slice();
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
    setOpen((prev) => ({ ...prev, [to]: prev[from], [from]: prev[to] }));
  };
  const add = (create: () => Item) => {
    const next = [...value, create()];
    onChange(next);
    setOpen((prev) => ({ ...prev, [next.length - 1]: true }));
  };
  const duplicate = (index: number) => {
    const copy = deepClone(value[index]);
    if (copy && typeof copy === 'object' && 'id' in copy) copy.id = newLocalId(spec.idPrefix || 'item');
    if (copy && typeof copy === 'object' && 'internalName' in copy && typeof copy.internalName === 'string') {
      copy.internalName = `${copy.internalName} (${t('نسخة', 'copy')})`.slice(0, 80);
    }
    const next = value.slice();
    next.splice(index + 1, 0, copy);
    onChange(next);
    setOpen((prev) => ({ ...prev, [index + 1]: true }));
  };
  const canAdd = !spec.fixed && (!spec.max || value.length < spec.max) && (spec.newItem || spec.addOptions?.length);
  const archivedCount = spec.archivable ? value.filter((v) => v?.status === 'archived').length : 0;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[13px] font-bold text-[#192B26] dark:text-[var(--color-ink)]">
            {l(spec.label)} <span className="font-normal text-[#64716B] tabular-nums">({value.length})</span>
          </p>
          {spec.help && <p className="text-[11.5px] text-[#64716B]">{l(spec.help)}</p>}
        </div>
        {archivedCount > 0 && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-[#64716B]">
            <input type="checkbox" className="accent-[#176B53]" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
            {t(`عرض المؤرشف (${archivedCount})`, `Show archived (${archivedCount})`)}
          </label>
        )}
      </div>
      {listIssues.map((issue, i) => (
        <InlineAlert key={i} tone={issue.severity === 'error' ? 'error' : 'warning'}>
          {issue.message}
        </InlineAlert>
      ))}
      <ol className="space-y-2">
        {value.map((item, index) => {
          const archived = spec.archivable && item?.status === 'archived';
          if (archived && !showArchived) return null;
          const itemPath = [...path, index];
          const itemIssues = issuesAt(env.issues, itemPath);
          const errorCount = itemIssues.filter((i) => i.severity === 'error').length;
          const expanded = Boolean(open[index]) || errorCount > 0;
          const removable = !spec.fixed && (spec.removable ? spec.removable(item) : true) && value.length > (spec.min || 0);
          return (
            <li
              key={item?.id || item?.key || index}
              onDragOver={(e) => {
                if (dragIndex !== null) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null) move(dragIndex, index);
                setDragIndex(null);
              }}
              className={`rounded-lg border bg-white dark:bg-transparent ${
                errorCount ? 'border-[#B42318]/40' : 'border-[#E3E8E4] dark:border-[var(--color-border)]'
              } ${archived ? 'opacity-70' : ''} ${dragIndex === index ? 'ring-2 ring-[#C4A16B]' : ''}`}
            >
              <div className="flex flex-wrap items-center gap-2 px-2.5 py-2">
                {!env.readOnly && value.length > 1 && (
                  <span
                    draggable
                    onDragStart={() => setDragIndex(index)}
                    onDragEnd={() => setDragIndex(null)}
                    className="cursor-grab text-[#64716B]"
                    title={t('اسحب لإعادة الترتيب', 'Drag to reorder')}
                    aria-hidden="true"
                  >
                    <GripVertical size={15} />
                  </span>
                )}
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpen((prev) => ({ ...prev, [index]: !expanded }))}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-start"
                >
                  <ChevronDown size={14} className={`shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                  <span className="truncate text-[12.5px] font-semibold text-[#192B26] dark:text-[var(--color-ink)]">
                    {spec.itemTitle(item, index, env) || `#${index + 1}`}
                  </span>
                  {archived && <StatusBadge tone="archived">{t('مؤرشف', 'Archived')}</StatusBadge>}
                  {errorCount > 0 && <StatusBadge tone="failed">{t(`${errorCount} خطأ`, `${errorCount} error(s)`)}</StatusBadge>}
                  {spec.itemBadges?.(item, env)}
                </button>
                {!env.readOnly && (
                  <span className="flex shrink-0 flex-wrap gap-1">
                    <IconBtn label={t('تحريك لأعلى', 'Move up')} disabled={index === 0} onClick={() => move(index, index - 1)}>
                      <ArrowUp size={13} />
                    </IconBtn>
                    <IconBtn label={t('تحريك لأسفل', 'Move down')} disabled={index === value.length - 1} onClick={() => move(index, index + 1)}>
                      <ArrowDown size={13} />
                    </IconBtn>
                    {spec.duplicable && canAdd && (
                      <IconBtn label={t('نسخ العنصر', 'Duplicate')} onClick={() => duplicate(index)}>
                        <Copy size={13} />
                      </IconBtn>
                    )}
                    {spec.archivable && (
                      <IconBtn
                        label={archived ? t('استعادة من الأرشيف', 'Restore') : t('أرشفة', 'Archive')}
                        onClick={() => {
                          const next = value.slice();
                          next[index] = { ...item, status: archived ? 'active' : 'archived' };
                          onChange(next);
                        }}
                      >
                        {archived ? <RotateCcw size={13} /> : <Archive size={13} />}
                      </IconBtn>
                    )}
                    {removable && (
                      <IconBtn label={t('حذف', 'Delete')} tone="danger" onClick={() => setPendingRemove(index)}>
                        <Trash2 size={13} />
                      </IconBtn>
                    )}
                  </span>
                )}
              </div>
              {expanded && (
                <div className="border-t border-[#E3E8E4] px-3 py-3 dark:border-[var(--color-border)]">
                  <FieldList
                    fields={spec.item}
                    parent={item}
                    onChange={(nextItem) => {
                      const next = value.slice();
                      next[index] = nextItem;
                      onChange(next);
                    }}
                    path={itemPath}
                    env={env}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {canAdd && !env.readOnly && (
        <div className="flex flex-wrap gap-2">
          {spec.newItem && (
            <CmsButton size="sm" icon={<Plus size={13} aria-hidden="true" />} onClick={() => add(spec.newItem!)}>
              {l(spec.addLabel) || t('إضافة عنصر', 'Add item')}
            </CmsButton>
          )}
          {spec.addOptions?.map((opt) => (
            <CmsButton key={opt.label.en} size="sm" icon={<Plus size={13} aria-hidden="true" />} onClick={() => add(opt.create)}>
              {l(opt.label)}
            </CmsButton>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={pendingRemove !== null}
        title={t('حذف العنصر؟', 'Delete item?')}
        message={t(
          'سيُحذف العنصر من المسودة فقط؛ لن يتأثر الموقع حتى تنشر التغييرات، ويمكنك استعادته من سجل الإصدارات.',
          'The item is removed from the draft only; the live site is unaffected until you publish, and you can restore it from revision history.'
        )}
        confirmLabel={t('حذف', 'Delete')}
        tone="danger"
        onClose={() => setPendingRemove(null)}
        onConfirm={() => {
          if (pendingRemove !== null) onChange(value.filter((_, i) => i !== pendingRemove));
          setOpen({});
          setPendingRemove(null);
        }}
      />
    </div>
  );
}

function RecordField({
  spec,
  value,
  onChange,
  path,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'record' }>;
  value: Record<string, Item>;
  onChange: (v: Record<string, Item>) => void;
  path: FormPath;
  env: FormEnv;
}) {
  const { l, t } = useAdminT();
  const [query, setQuery] = useState('');
  const entries = spec.entries(env, value);
  const filtered = query.trim()
    ? entries.filter((e) => `${e.label} ${e.key} ${e.hint || ''}`.toLowerCase().includes(query.trim().toLowerCase()))
    : entries;
  return (
    <div className="space-y-2">
      {spec.label && <p className="text-[13px] font-bold text-[#192B26] dark:text-[var(--color-ink)]">{l(spec.label)}</p>}
      {spec.help && <p className="text-[11.5px] text-[#64716B]">{l(spec.help)}</p>}
      {spec.searchable && (
        <input
          className={INPUT_CLASS}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('تصفية القائمة…', 'Filter…')}
          aria-label={t('تصفية القائمة', 'Filter list')}
        />
      )}
      <div className="space-y-2">
        {filtered.map((entry) => {
          const current = value[entry.key] ?? spec.defaultEntry?.(entry.key);
          const entryPath = [...path, entry.key];
          const errors = issuesAt(env.issues, entryPath).filter((i) => i.severity === 'error').length;
          return (
            <details
              key={entry.key}
              open={errors > 0 || undefined}
              className="group rounded-lg border border-[#E3E8E4] bg-white dark:bg-transparent dark:border-[var(--color-border)]"
            >
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-3 py-2.5 [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 items-center gap-2">
                  <ChevronDown size={14} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
                  <span className="truncate text-[12.5px] font-semibold text-[#192B26] dark:text-[var(--color-ink)]">{entry.label}</span>
                  {entry.hint && <span className="truncate text-[11px] text-[#64716B]">{entry.hint}</span>}
                </span>
                <span className="flex items-center gap-1.5">
                  {errors > 0 && <StatusBadge tone="failed">{t(`${errors} خطأ`, `${errors} error(s)`)}</StatusBadge>}
                  {spec.entryBadges?.(current, entry.key)}
                </span>
              </summary>
              <div className="border-t border-[#E3E8E4] px-3 py-3 dark:border-[var(--color-border)]">
                <FieldList
                  fields={typeof spec.item === 'function' ? spec.item(entry.key) : spec.item}
                  parent={current}
                  onChange={(next) => onChange({ ...value, [entry.key]: next })}
                  path={entryPath}
                  env={env}
                />
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- Rich text */

const BLOCK_TYPES: Array<{ type: RichBlock['type']; label: AdminLabel }> = [
  { type: 'paragraph', label: { ar: 'فقرة', en: 'Paragraph' } },
  { type: 'heading', label: { ar: 'عنوان', en: 'Heading' } },
  { type: 'list', label: { ar: 'قائمة', en: 'List' } },
  { type: 'notice', label: { ar: 'تنبيه', en: 'Notice' } },
  { type: 'image', label: { ar: 'صورة', en: 'Image' } },
];

function newBlock(type: RichBlock['type']): RichBlock {
  switch (type) {
    case 'heading':
      return { type: 'heading', level: 2, text: [] };
    case 'list':
      return { type: 'list', ordered: false, items: [] };
    case 'notice':
      return { type: 'notice', tone: 'info', text: [] };
    case 'image':
      return { type: 'image', image: '', alt: '', caption: '' };
    default:
      return { type: 'paragraph', text: [] };
  }
}

function MarkupInput({
  runs,
  onRuns,
  multiline,
  dir,
  disabled,
  label,
}: {
  runs: RichInline[];
  onRuns: (runs: RichInline[]) => void;
  multiline?: boolean;
  dir: 'rtl' | 'ltr';
  disabled: boolean;
  label: string;
}) {
  const external = inlinesToMarkup(runs);
  const [text, setText] = useState(external);
  useEffect(() => {
    if (inlinesToMarkup(parseInlineMarkup(text)) !== external) setText(external);
  }, [external]);
  const update = (next: string) => {
    setText(next);
    onRuns(parseInlineMarkup(next));
  };
  return multiline ? (
    <textarea aria-label={label} dir={dir} rows={4} className={TEXTAREA_CLASS} value={text} disabled={disabled} onChange={(e) => update(e.target.value)} />
  ) : (
    <input aria-label={label} dir={dir} className={INPUT_CLASS} value={text} disabled={disabled} onChange={(e) => update(e.target.value)} />
  );
}

function BlocksField({
  spec,
  value,
  onChange,
  path,
  env,
}: {
  spec: Extract<FieldSpec, { kind: 'blocks' }>;
  value: BilingualBlocks | undefined;
  onChange: (v: BilingualBlocks) => void;
  path: FormPath;
  env: FormEnv;
}) {
  const { l, t } = useAdminT();
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const current: BilingualBlocks = { ar: value?.ar ?? [], en: value?.en ?? [] };
  const blocks = current[lang];
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const setBlocks = (next: RichBlock[]) => onChange({ ...current, [lang]: next });
  const updateBlock = (index: number, next: RichBlock) => setBlocks(blocks.map((b, i) => (i === index ? next : b)));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= blocks.length) return;
    const next = blocks.slice();
    const [b] = next.splice(from, 1);
    next.splice(to, 0, b);
    setBlocks(next);
  };
  const issues = issuesAt(env.issues, path);
  return (
    <FieldShell
      label={l(spec.label)}
      help={
        l(spec.help) ||
        t(
          'محتوى منسق آمن: **نص عريض** و *مائل* و [نص الرابط](https://example.sa) أو [رابط داخلي](/pricing). لا يُسمح بأي HTML.',
          'Safe formatted content: **bold**, *italic*, [link text](https://example.sa) or [internal link](/pricing). HTML is not allowed.'
        )
      }
      issues={issues}
    >
      <div className="space-y-2 rounded-lg border border-[#E3E8E4] p-3 dark:border-[var(--color-border)]">
        <div role="tablist" className="flex gap-1">
          {(['ar', 'en'] as const).map((lg) => (
            <button
              key={lg}
              type="button"
              role="tab"
              aria-selected={lang === lg}
              onClick={() => setLang(lg)}
              className={`h-7 rounded-md px-2.5 text-[12px] font-semibold cursor-pointer ${
                lang === lg ? 'bg-[#103D35] text-white' : 'bg-[#F7F8F6] text-[#64716B]'
              }`}
            >
              {lg === 'ar' ? t('العربية', 'Arabic') : t('الإنجليزية', 'English')} ({current[lg].length})
            </button>
          ))}
        </div>
        {blocks.length === 0 && (
          <p className="text-[12px] text-[#64716B]">{t('لا يوجد محتوى إضافي بهذه اللغة.', 'No additional content in this language.')}</p>
        )}
        <ol className="space-y-2">
          {blocks.map((block, index) => (
            <li key={index} className="space-y-2 rounded-md border border-[#E3E8E4] bg-[#FBFCFB] p-2.5 dark:bg-transparent dark:border-[var(--color-border)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-bold text-[#103D35] dark:text-[var(--color-ink)]">
                  {l(BLOCK_TYPES.find((b) => b.type === block.type)?.label)}
                </span>
                {!env.readOnly && (
                  <span className="flex gap-1">
                    <IconBtn label={t('تحريك لأعلى', 'Move up')} disabled={index === 0} onClick={() => move(index, index - 1)}>
                      <ArrowUp size={13} />
                    </IconBtn>
                    <IconBtn label={t('تحريك لأسفل', 'Move down')} disabled={index === blocks.length - 1} onClick={() => move(index, index + 1)}>
                      <ArrowDown size={13} />
                    </IconBtn>
                    <IconBtn label={t('حذف الكتلة', 'Delete block')} tone="danger" onClick={() => setBlocks(blocks.filter((_, i) => i !== index))}>
                      <Trash2 size={13} />
                    </IconBtn>
                  </span>
                )}
              </div>
              {block.type === 'heading' && (
                <div className="grid gap-2 sm:grid-cols-[110px_1fr]">
                  <select
                    className={INPUT_CLASS}
                    value={block.level}
                    disabled={env.readOnly}
                    aria-label={t('مستوى العنوان', 'Heading level')}
                    onChange={(e) => updateBlock(index, { ...block, level: Number(e.target.value) === 3 ? 3 : 2 })}
                  >
                    <option value={2}>{t('عنوان رئيسي', 'Heading')}</option>
                    <option value={3}>{t('عنوان فرعي', 'Subheading')}</option>
                  </select>
                  <MarkupInput runs={block.text} onRuns={(text) => updateBlock(index, { ...block, text })} dir={dir} disabled={env.readOnly} label={t('نص العنوان', 'Heading text')} />
                </div>
              )}
              {block.type === 'paragraph' && (
                <MarkupInput runs={block.text} onRuns={(text) => updateBlock(index, { ...block, text })} multiline dir={dir} disabled={env.readOnly} label={t('نص الفقرة', 'Paragraph text')} />
              )}
              {block.type === 'notice' && (
                <div className="grid gap-2 sm:grid-cols-[130px_1fr]">
                  <select
                    className={INPUT_CLASS}
                    value={block.tone}
                    disabled={env.readOnly}
                    aria-label={t('نوع التنبيه', 'Notice tone')}
                    onChange={(e) => updateBlock(index, { ...block, tone: e.target.value as 'info' | 'warning' | 'success' })}
                  >
                    <option value="info">{t('معلومة', 'Info')}</option>
                    <option value="warning">{t('تحذير', 'Warning')}</option>
                    <option value="success">{t('نجاح', 'Success')}</option>
                  </select>
                  <MarkupInput runs={block.text} onRuns={(text) => updateBlock(index, { ...block, text })} multiline dir={dir} disabled={env.readOnly} label={t('نص التنبيه', 'Notice text')} />
                </div>
              )}
              {block.type === 'list' && (
                <ListBlockEditor block={block} dir={dir} disabled={env.readOnly} onChange={(next) => updateBlock(index, next)} />
              )}
              {block.type === 'image' && (
                <div className="space-y-2">
                  <ImageField
                    spec={{ kind: 'image', key: 'image', label: { ar: 'الصورة', en: 'Image' }, folder: 'pages', allowEmpty: false }}
                    value={block.image}
                    onChange={(image) => updateBlock(index, { ...block, image })}
                    issues={issuesAt(env.issues, [...path, lang, index, 'image'])}
                    env={env}
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      dir={dir}
                      className={INPUT_CLASS}
                      value={block.alt}
                      maxLength={200}
                      placeholder={t('النص البديل (مطلوب)', 'Alt text (required)')}
                      aria-label={t('النص البديل', 'Alt text')}
                      disabled={env.readOnly}
                      onChange={(e) => updateBlock(index, { ...block, alt: e.target.value })}
                    />
                    <input
                      dir={dir}
                      className={INPUT_CLASS}
                      value={block.caption}
                      maxLength={200}
                      placeholder={t('تعليق تحت الصورة (اختياري)', 'Caption (optional)')}
                      aria-label={t('التعليق', 'Caption')}
                      disabled={env.readOnly}
                      onChange={(e) => updateBlock(index, { ...block, caption: e.target.value })}
                    />
                  </div>
                </div>
              )}
            </li>
          ))}
        </ol>
        {!env.readOnly && (
          <div className="flex flex-wrap gap-1.5">
            {BLOCK_TYPES.map((bt) => (
              <CmsButton key={bt.type} size="sm" icon={<Plus size={12} aria-hidden="true" />} onClick={() => setBlocks([...blocks, newBlock(bt.type)])}>
                {l(bt.label)}
              </CmsButton>
            ))}
          </div>
        )}
      </div>
    </FieldShell>
  );
}

function ListBlockEditor({
  block,
  dir,
  disabled,
  onChange,
}: {
  block: Extract<RichBlock, { type: 'list' }>;
  dir: 'rtl' | 'ltr';
  disabled: boolean;
  onChange: (next: Extract<RichBlock, { type: 'list' }>) => void;
}) {
  const { t } = useAdminT();
  const external = useMemo(() => block.items.map((runs) => inlinesToMarkup(runs)).join('\n'), [block.items]);
  const [text, setText] = useState(external);
  useEffect(() => {
    const parsed = text.split('\n').filter((line) => line.trim()).map((line) => inlinesToMarkup(parseInlineMarkup(line))).join('\n');
    if (parsed !== external) setText(external);
  }, [external]);
  return (
    <div className="space-y-1.5">
      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px]">
        <input
          type="checkbox"
          className="accent-[#176B53]"
          checked={block.ordered}
          disabled={disabled}
          onChange={(e) => onChange({ ...block, ordered: e.target.checked })}
        />
        {t('قائمة مرقمة', 'Numbered list')}
      </label>
      <textarea
        dir={dir}
        rows={4}
        className={TEXTAREA_CLASS}
        value={text}
        disabled={disabled}
        aria-label={t('عناصر القائمة (سطر لكل عنصر)', 'List items (one per line)')}
        onChange={(e) => {
          setText(e.target.value);
          onChange({
            ...block,
            items: e.target.value
              .split('\n')
              .filter((line) => line.trim())
              .map((line) => parseInlineMarkup(line)),
          });
        }}
      />
    </div>
  );
}
