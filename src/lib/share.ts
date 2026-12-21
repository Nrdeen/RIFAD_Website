import type { Listing } from '../types/marketplace';
import { formatPriceSar } from './format';
import { buildListingShareUrl } from './router';

export interface ListingSharePayload {
  title: string;
  summary: string;
  url: string;
  whatsappHref: string;
}

export function buildListingSharePayload({
  listing,
  breedName,
  regionName,
}: {
  listing: Listing;
  breedName?: string;
  regionName?: string;
}): ListingSharePayload {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const url = buildListingShareUrl(listing.id, origin || undefined);
  const priceText = formatPriceSar(listing.priceAmount);
  const parts = [listing.title, breedName, regionName, listing.city, priceText].filter(Boolean);
  const summary = parts.join(' — ');
  const whatsappText = `${summary}\n${url}`;
  return {
    title: listing.title,
    summary,
    url,
    whatsappHref: `https://wa.me/?text=${encodeURIComponent(whatsappText)}`,
  };
}

export function canUseNativeShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function copyTextWithFallback(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function triggerNativeShareWithFallback({
  title,
  text,
  url,
  onFallbackCopy,
}: {
  title: string;
  text: string;
  url: string;
  onFallbackCopy: () => Promise<void> | void;
}): Promise<void> {
  if (canUseNativeShare()) {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
    }
  }
  await onFallbackCopy();
}
