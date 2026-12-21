import { HelpCircle } from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import { helpArticlePath } from '../../lib/cms/help-center';

export interface ContextualHelpLinkProps {
  articleSlug: string;
  className?: string;
  onOpenPath?: (path: string) => void;
}

function openHelpPath(path: string, onOpenPath?: (path: string) => void) {
  if (onOpenPath) {
    onOpenPath(path);
    return;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('rifad:navigate', { detail: { href: path } }));
  }
}

/** Compact inline link to a published help article (no modal clutter). */
export function ContextualHelpLink({ articleSlug, className = '', onOpenPath }: ContextualHelpLinkProps) {
  const { isEn } = useI18n();
  return (
    <button
      type="button"
      onClick={() => openHelpPath(helpArticlePath(articleSlug), onOpenPath)}
      className={`inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-[#96734B] hover:text-[#C79A54] underline-offset-2 hover:underline cursor-pointer ${className}`}
    >
      <HelpCircle size={13} aria-hidden="true" className="shrink-0" />
      <span>{isEn ? 'Help' : 'مساعدة'}</span>
    </button>
  );
}