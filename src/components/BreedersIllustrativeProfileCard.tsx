import { MapPin, Sparkles } from 'lucide-react';
import type { ShowcaseItem } from '../lib/cms/types';
import { useCms } from '../lib/cms/context';
import { useI18n } from '../lib/i18n';
import { SafeImage } from './SafeImage';

interface BreedersIllustrativeProfileCardProps {
  item: ShowcaseItem;
}

export function BreedersIllustrativeProfileCard({ item }: BreedersIllustrativeProfileCardProps) {
  const { isEn } = useI18n();
  const { text, image } = useCms();
  const monogram = (text(item.title).trim().charAt(0) || 'م').toUpperCase();
  const img = image(item.image)?.src;

  return (
    <article className="rifad-card-hover group relative bg-white dark:bg-[var(--color-surface)] text-[var(--color-ink)] rounded-2xl border border-[var(--color-border)] shadow-[0_6px_22px_-16px_rgba(61,46,32,0.12)] dark:shadow-[0_6px_22px_-16px_rgba(0,0,0,0.42)] overflow-hidden flex flex-col w-full min-w-0">
      <span className="absolute top-3 end-3 z-10 inline-flex items-center gap-1 rounded-lg bg-[var(--color-cream)] dark:bg-[var(--color-canvas)] border border-[var(--color-border)] px-2 py-1 text-[10px] font-bold text-[var(--color-gold-hover)] dark:text-[var(--color-gold)]">
        <Sparkles size={11} aria-hidden="true" />
        {text(item.disclosure)}
      </span>

      {img ? (
        <div className="relative h-36 w-full bg-[var(--color-cream)]">
          <SafeImage src={img} alt="" className="h-full w-full object-cover" />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent"
          />
        </div>
      ) : null}

      <div className="p-5 sm:p-6 flex flex-col gap-4 flex-1 min-w-0">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            aria-hidden="true"
            className="w-12 h-12 rounded-xl font-display text-lg font-extrabold flex items-center justify-center shrink-0 bg-[#F5F2EC] dark:bg-[var(--color-surface-warm)] text-[var(--color-ink)] border border-[var(--color-border)]"
          >
            {monogram}
          </div>
          <div className="min-w-0 flex-1 pe-16">
            <h3 className="font-display text-base sm:text-[17px] font-extrabold text-[var(--color-ink)] leading-snug">
              {text(item.title)}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--color-muted)] font-medium">
              <MapPin size={12} className="text-[var(--color-gold-hover)] shrink-0" aria-hidden="true" />
              <span>{text(item.city)}</span>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--color-border)]/70 space-y-1.5 min-w-0">
          <p className="text-xs font-bold text-[var(--color-green-ink)] dark:text-[var(--color-gold)]">
            {isEn ? 'Specialty: ' : 'التخصص: '}
            <span className="text-[var(--color-ink)] font-semibold">{text(item.breedLabel)}</span>
          </p>
          <p className="text-xs sm:text-[13px] text-[var(--color-muted)] leading-relaxed line-clamp-3">
            {text(item.summary)}
          </p>
        </div>
      </div>
    </article>
  );
}