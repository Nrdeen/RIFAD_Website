import { Facebook, Instagram, Linkedin, Youtube } from 'lucide-react';
import type { SocialPlatform } from '../../lib/cms/types';

export const SOCIAL_LABELS: Record<SocialPlatform, { ar: string; en: string }> = {
  x: { ar: 'منصة إكس', en: 'X' },
  instagram: { ar: 'إنستغرام', en: 'Instagram' },
  snapchat: { ar: 'سناب شات', en: 'Snapchat' },
  tiktok: { ar: 'تيك توك', en: 'TikTok' },
  youtube: { ar: 'يوتيوب', en: 'YouTube' },
  facebook: { ar: 'فيسبوك', en: 'Facebook' },
  linkedin: { ar: 'لينكد إن', en: 'LinkedIn' },
};

const LETTER_GLYPHS: Partial<Record<SocialPlatform, string>> = { x: '𝕏', snapchat: 'S', tiktok: 'T' };

export function SocialGlyph({ platform, size = 16 }: { platform: SocialPlatform; size?: number }) {
  if (platform === 'instagram') return <Instagram size={size} aria-hidden="true" />;
  if (platform === 'youtube') return <Youtube size={size} aria-hidden="true" />;
  if (platform === 'facebook') return <Facebook size={size} aria-hidden="true" />;
  if (platform === 'linkedin') return <Linkedin size={size} aria-hidden="true" />;
  return (
    <span aria-hidden="true" className="text-[13px] font-bold leading-none">
      {LETTER_GLYPHS[platform] || '•'}
    </span>
  );
}
