import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  Headphones,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { PageView } from '../lib/router';
import { useI18n } from '../lib/i18n';
import { useCms, useCmsNavigate } from '../lib/cms/context';
import { createDefaultDoc } from '../lib/cms/defaults';
import { pickList } from '../lib/cms/runtime';
import type { Bilingual, HowStepCms } from '../lib/cms/types';

const defaultHow = createDefaultDoc('pages').how;

function fillBiField(published: Bilingual, fallback: Bilingual): Bilingual {
  return {
    ar: published.ar || fallback.ar,
    en: published.en || fallback.en,
  };
}

/** Shipped EN (and AR gaps) when owner published steps predate bilingual defaults — does not write CMS. */
function mergeHowStepsWithDefaults(live: HowStepCms[], defaults: HowStepCms[]): HowStepCms[] {
  return live.map((step, index) => {
    const def = defaults.find((d) => d.id === step.id) ?? defaults[index];
    if (!def) return step;
    return {
      ...step,
      title: fillBiField(step.title, def.title),
      body: fillBiField(step.body, def.body),
      actionLabel: fillBiField(step.actionLabel, def.actionLabel),
      target: step.target || def.target,
    };
  });
}
import { CmsRichText, usePageCopy } from './cms/CmsPublic';
import { DynamicHeroBanner } from './DynamicHeroBanner';

interface HowItWorksViewProps {
  onNavigate: (page: PageView) => void;
  onContactSupport: () => void;
}

export function HowItWorksView({ onNavigate, onContactSupport }: HowItWorksViewProps) {
  const [roleTab, setRoleTab] = useState<'buyer' | 'seller' | 'breeder'>('buyer');
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const { lang, isEn, dir } = useI18n();
  const { docs, text } = useCms();
  const cmsNavigate = useCmsNavigate();
  const pageCopy = usePageCopy();
  const how = docs.pages.how;
  const DirArrow = isEn ? ArrowRight : ArrowLeft;

  const roleSteps = useMemo((): HowStepCms[] => {
    if (roleTab === 'buyer') return mergeHowStepsWithDefaults(how.buyerSteps, defaultHow.buyerSteps);
    if (roleTab === 'breeder') return mergeHowStepsWithDefaults(how.breederSteps, defaultHow.breederSteps);
    return mergeHowStepsWithDefaults(how.sellerSteps, defaultHow.sellerSteps);
  }, [how.buyerSteps, how.breederSteps, how.sellerSteps, roleTab]);

  const toSteps = (items: HowStepCms[]) =>
    items.map((step, index) => ({
      num: String(index + 1).padStart(2, '0'),
      title: text(step.title),
      body: text(step.body),
      actionLabel: text(step.actionLabel),
      target: step.target,
    }));

  const steps = useMemo(() => toSteps(roleSteps), [roleSteps, text]);
  const activeStep = steps[Math.min(activeStepIdx, Math.max(steps.length - 1, 0))] || steps[0];
  const stepTotal = String(steps.length).padStart(2, '0');

  useEffect(() => {
    setActiveStepIdx(0);
  }, [roleTab]);

  useEffect(() => {
    if (activeStepIdx >= steps.length) setActiveStepIdx(0);
  }, [activeStepIdx, steps.length]);

  const safeBuyingRules = pickList(how.safetyRules, lang);
  const howBody = lang === 'en' && how.body.en.length ? how.body.en : how.body.ar;
  const safetyHeading = text(how.safetyTitle) || pageCopy.text('how.safety.title');

  const setRole = (tab: 'buyer' | 'seller' | 'breeder') => {
    setRoleTab(tab);
    setActiveStepIdx(0);
  };

  const stepCounterLabel = isEn
    ? `Step ${activeStep?.num ?? '01'} / ${stepTotal}`
  : `خطوة ${activeStep?.num ?? '01'} / ${stepTotal}`;

  return (
    <section dir={dir} className="bg-[var(--color-canvas)] transition-colors">
      <DynamicHeroBanner
        pageKey="how-it-works"
        variant="oasis-horizon"
        breadcrumbs={[
          { label: isEn ? 'Home' : 'الرئيسية', onClick: () => onNavigate('home') },
          { label: isEn ? 'How it works' : 'كيف يعمل السوق' },
        ]}
        contextLabel={
          roleTab === 'buyer'
            ? `${isEn ? 'Buyer journey' : 'مسار المشتري'} · ${steps.length} ${isEn ? 'steps' : 'خطوات'}`
            : roleTab === 'breeder'
              ? `${isEn ? 'Breeder journey' : 'مسار المربي'} · ${steps.length} ${isEn ? 'steps' : 'خطوات'}`
              : `${isEn ? 'Seller journey' : 'مسار البائع'} · ${steps.length} ${isEn ? 'steps' : 'خطوات'}`
        }
        actions={
          <div
            role="tablist"
            aria-label={isEn ? 'Choose your marketplace role' : 'اختر دورك في السوق'}
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-xs shrink-0 max-w-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'buyer'}
              onClick={() => setRole('buyer')}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                roleTab === 'buyer'
                  ? 'bg-[var(--color-green)] text-white'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              {isEn ? 'Buyer' : 'أنا مشترٍ'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'seller'}
              onClick={() => setRole('seller')}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                roleTab === 'seller'
                  ? 'bg-[var(--color-green)] text-white'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              {isEn ? 'Seller' : 'أنا بائع'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'breeder'}
              onClick={() => setRole('breeder')}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                roleTab === 'breeder'
                  ? 'bg-[var(--color-green)] text-white'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              {isEn ? 'Breeder' : 'أنا مربٍ'}
            </button>
          </div>
        }
        visual={
          activeStep && (
          <div className="flex flex-col justify-between h-full gap-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/15">
              <span className="text-xs font-extrabold text-white">
                {roleTab === 'buyer'
                  ? isEn
                    ? 'Buyer stages'
                    : 'مراحل الشراء'
                  : roleTab === 'breeder'
                    ? isEn
                      ? 'Breeder profile & listings'
                      : 'ملف المربي والإعلانات'
                    : isEn
                      ? 'Publish & sell'
                      : 'مراحل النشر والبيع'}
              </span>
              <span className="text-[11px] font-bold text-[#E4D1AB] tabular-nums">{stepCounterLabel}</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {steps.map((s, idx) => {
                const selected = idx === activeStepIdx;
                return (
                  <button
                    key={`${roleTab}-${s.num}`}
                    type="button"
                    onClick={() => setActiveStepIdx(idx)}
                    className={`p-2 rounded-xl border text-start transition-colors cursor-pointer space-y-0.5 ${
                      selected
                        ? 'bg-white/15 border-[#E4D1AB] text-white'
                        : 'bg-white/[0.06] border-white/15 text-[#E4D1AB]/85 hover:border-[#E4D1AB]/60'
                    }`}
                  >
                    <span className="font-display text-[11px] font-extrabold text-[#E4D1AB] tabular-nums block">
                      {s.num}
                    </span>
                    <span className="block text-[11px] font-bold text-white line-clamp-1">
                      {s.title}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="p-2.5 rounded-xl bg-white/[0.06] border border-white/15 space-y-2">
              <p className="text-[11px] text-[#E4D1AB]/85 leading-relaxed line-clamp-2">
                {activeStep.body}
              </p>
              <button
                type="button"
                onClick={() => cmsNavigate(activeStep.target)}
                className="w-full min-h-[34px] px-3 py-1 rounded-lg bg-[#C79A54] hover:bg-[#D4AA68] text-[#1A140D] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>{activeStep.actionLabel}</span>
                <DirArrow size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
          )
        }
        interactiveDock={
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-muted)]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1 font-bold text-[var(--color-green-ink)] dark:text-[#C79A54]">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>{pageCopy.text('how.dock.label')}</span>
              </span>
              <span>{pageCopy.text('how.dock.item1')}</span>
              <span>{pageCopy.text('how.dock.item2')}</span>
              <span>{pageCopy.text('how.dock.item3')}</span>
            </div>
            <button
              type="button"
              onClick={onContactSupport}
              className="min-h-[32px] px-3 py-1 rounded-lg bg-[var(--color-canvas)] border border-[var(--color-border)] hover:border-[var(--color-border)] text-[var(--color-ink)] font-bold cursor-pointer transition-colors"
            >
              {pageCopy.text('how.dock.cta')}
            </button>
          </div>
        }
      />

      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-10 space-y-7 sm:space-y-10">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {steps.map((step) => (
          <article
            key={`${roleTab}-${step.num}`}
            className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-6 flex flex-col justify-between gap-5 shadow-2xs"
          >
            <div className="space-y-2.5">
              <span className="font-display text-2xl font-extrabold text-[var(--color-gold)] tabular-nums block">
                {step.num}
              </span>
              <h2 className="font-display text-lg font-extrabold text-[var(--color-ink)]">
                {step.title}
              </h2>
              <p className="text-sm text-[var(--color-muted)] leading-relaxed">{step.body}</p>
            </div>
            <button
              type="button"
              onClick={() => cmsNavigate(step.target)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/60 hover:bg-[var(--color-green)] hover:text-white hover:border-[var(--color-green)] text-xs font-bold text-[var(--color-green-ink)] inline-flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span>{step.actionLabel}</span>
              <DirArrow size={14} aria-hidden="true" />
            </button>
          </article>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[var(--color-cream)]/60 rounded-2xl border border-[var(--color-border)] p-6 space-y-4">
          <h2 className="font-display text-xl font-extrabold text-[var(--color-ink)]">
            {pageCopy.text('how.pillars.title')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { icon: BadgeCheck, title: pageCopy.text('how.pillar1.title'), desc: pageCopy.text('how.pillar1.desc') },
              { icon: ClipboardCheck, title: pageCopy.text('how.pillar2.title'), desc: pageCopy.text('how.pillar2.desc') },
              { icon: MessageSquare, title: pageCopy.text('how.pillar3.title'), desc: pageCopy.text('how.pillar3.desc') },
              { icon: Headphones, title: pageCopy.text('how.pillar4.title'), desc: pageCopy.text('how.pillar4.desc') },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] p-4 flex items-start gap-3"
                >
                  <span className="w-9 h-9 rounded-lg bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center shrink-0">
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-bold text-[var(--color-ink)]">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--color-muted)] leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[var(--color-green-ink)]">
              <ShieldCheck size={20} aria-hidden="true" />
              <h2 className="font-display text-xl font-extrabold text-[var(--color-ink)]">
                {safetyHeading}
              </h2>
            </div>

            <ul className="space-y-3 text-sm text-[var(--color-ink)] leading-relaxed">
              {safeBuyingRules.map((rule) => (
                <li key={rule} className="flex items-start gap-2.5">
                  <CheckCircle2
                    size={16}
                    className="text-[var(--color-green-ink)] shrink-0 mt-1"
                    aria-hidden="true"
                  />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[var(--color-muted)] inline-flex items-center gap-1.5">
              <ShieldAlert size={14} className="text-[var(--color-gold)]" aria-hidden="true" />
              <span>{pageCopy.text('how.safety.question')}</span>
            </span>
            <button
              type="button"
              onClick={onContactSupport}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-bold cursor-pointer"
            >
              {pageCopy.text('how.safety.cta')}
            </button>
          </div>
        </div>
      </div>

      {howBody.length > 0 && (
        <article className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-6 sm:p-7">
          <CmsRichText blocks={howBody} />
        </article>
      )}
      </div>
    </section>
  );
}