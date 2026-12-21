import { BRAND_LOGO } from '../../src/lib/brand';

export interface NewsletterBrandConfig {
  nameAr: string;
  nameEn: string;
  accentColor?: string;
  /** Optional absolute URL for unified horizontal logo in email header. */
  logoUrl?: string;
}

export function wrapNewsletterHtml(
  bodyHtml: string,
  opts: { locale: 'ar' | 'en'; brand: NewsletterBrandConfig }
): string {
  const dir = opts.locale === 'ar' ? 'rtl' : 'ltr';
  const brand = opts.locale === 'ar' ? opts.brand.nameAr : opts.brand.nameEn;
  const accent = opts.brand.accentColor || '#4E3B29';
  const logoSrc = (opts.brand.logoUrl || BRAND_LOGO.png256).replace(/"/g, '');
  const safeBrand = brand.replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const logoBlock = `<img src="${logoSrc}" alt="${safeBrand}" width="220" height="56" style="display:block;max-width:220px;height:auto;border:0" />`;
  return `<!DOCTYPE html><html lang="${opts.locale}" dir="${dir}"><head><meta charset="utf-8"></head><body style="margin:0;font-family:system-ui,sans-serif;background:#F5EFE4;color:#1A140D"><table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px"><table width="600" style="max-width:100%;background:#fff;border-radius:12px;padding:24px;border:1px solid #E8DCC8"><tr><td style="border-bottom:3px solid ${accent};padding-bottom:12px">${logoBlock}</td></tr><tr><td style="padding-top:16px">${bodyHtml}</td></tr></table></td></tr></table></body></html>`;
}

export function wrapNewsletterText(body: string, brand: NewsletterBrandConfig, locale: 'ar' | 'en'): string {
  const name = locale === 'ar' ? brand.nameAr : brand.nameEn;
  return `${name}\n\n${body}`;
}