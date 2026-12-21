import crypto from 'node:crypto';
import { inspectMediaMagicBytes, MAX_IMAGE_BYTES, MediaUploadError, sanitizeOriginalName } from '../media';
import { buildObjectKey } from '../mediaStorage';

export const CMS_MEDIA_FOLDERS = ['banners', 'logos', 'icons', 'pages', 'categories', 'seo', 'general'] as const;
export type CmsMediaFolder = (typeof CMS_MEDIA_FOLDERS)[number];

export const CMS_MEDIA_LIMITS = {
  maxFileBytes: MAX_IMAGE_BYTES,
  maxItems: 1500,
  maxTotalBytes: 400 * 1024 * 1024,
  maxSide: 8192,
  minSide: 16,
  maxPixels: 40_000_000,
  variantWidths: [480, 768, 1280, 1920] as const,
  maxHistory: 5,
};

export interface InspectedImage {
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: 'jpg' | 'png' | 'webp';
  width: number;
  height: number;
  sha256: string;
  bytes: number;
}

function jpegSize(buf: Buffer): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) return null;
    let marker = buf[offset + 1];
    while (marker === 0xff && offset + 2 < buf.length) {
      offset++;
      marker = buf[offset + 1];
    }
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      offset += 2;
      continue;
    }
    const len = buf.readUInt16BE(offset + 2);
    if (len < 2) return null;
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof && offset + 9 < buf.length) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    offset += 2 + len;
  }
  return null;
}

function pngSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24 || buf.subarray(12, 16).toString('ascii') !== 'IHDR') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function webpSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 30) return null;
  const chunk = buf.subarray(12, 16).toString('ascii');
  if (chunk === 'VP8 ') {
    if (buf[23] !== 0x9d || buf[24] !== 0x01 || buf[25] !== 0x2a) return null;
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === 'VP8L') {
    if (buf[20] !== 0x2f) return null;
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') {
    return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  }
  return null;
}

/**
 * Validates an uploaded CMS image from its bytes only: JPEG, PNG or WebP magic bytes (SVG, HTML,
 * scripts and every other format are refused), decoded header dimensions, and decompression-bomb limits.
 */
export function inspectCmsImage(bytes: Buffer): InspectedImage {
  if (!Buffer.isBuffer(bytes) || bytes.length === 0) {
    throw new MediaUploadError(400, 'لم يتم إرفاق صورة', 'empty_upload');
  }
  if (bytes.length > CMS_MEDIA_LIMITS.maxFileBytes) {
    throw new MediaUploadError(413, 'حجم الصورة يتجاوز 5 ميجابايت', 'payload_too_large');
  }
  const detected = inspectMediaMagicBytes(bytes);
  if (!detected || detected.kind !== 'image') {
    throw new MediaUploadError(415, 'يُسمح فقط بصور JPEG أو PNG أو WebP (يُرفض SVG والملفات التنفيذية)', 'unsupported_media_type');
  }
  const size =
    detected.mimeType === 'image/png' ? pngSize(bytes) : detected.mimeType === 'image/jpeg' ? jpegSize(bytes) : webpSize(bytes);
  if (!size || !Number.isFinite(size.width) || !Number.isFinite(size.height)) {
    throw new MediaUploadError(422, 'تعذر قراءة أبعاد الصورة؛ قد يكون الملف تالفاً', 'unreadable_image');
  }
  const { width, height } = size;
  if (width < CMS_MEDIA_LIMITS.minSide || height < CMS_MEDIA_LIMITS.minSide) {
    throw new MediaUploadError(422, 'أبعاد الصورة صغيرة جداً (16 بكسل على الأقل)', 'image_too_small');
  }
  if (width > CMS_MEDIA_LIMITS.maxSide || height > CMS_MEDIA_LIMITS.maxSide || width * height > CMS_MEDIA_LIMITS.maxPixels) {
    throw new MediaUploadError(422, 'أبعاد الصورة كبيرة جداً (الحد 8192 بكسل و40 ميجابكسل)', 'image_too_large');
  }
  return {
    mime: detected.mimeType as InspectedImage['mime'],
    ext: detected.ext as InspectedImage['ext'],
    width,
    height,
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    bytes: bytes.length,
  };
}

export function newCmsMediaId(): string {
  return `cmsm_${crypto.randomBytes(12).toString('hex')}`;
}

export function cmsObjectKey(ext: string, keyPrefix?: string): string {
  const filename = `med_${crypto.randomUUID()}.${ext}`;
  return buildObjectKey(filename, [keyPrefix, 'cms'].filter(Boolean).join('/'));
}

export function cleanMediaName(raw: string | undefined, ext: string): string {
  return sanitizeOriginalName(raw, ext);
}

export function isCmsMediaFolder(value: unknown): value is CmsMediaFolder {
  return typeof value === 'string' && (CMS_MEDIA_FOLDERS as readonly string[]).includes(value);
}

/** Variants are downscaled WebP renditions generated in the admin browser; geometry must match the original. */
export function validateVariant(
  original: { width: number; height: number },
  variant: InspectedImage,
  declaredWidth: number
): void {
  if (!(CMS_MEDIA_LIMITS.variantWidths as readonly number[]).includes(declaredWidth)) {
    throw new MediaUploadError(400, 'عرض النسخة المصغرة غير مدعوم', 'invalid_variant_width');
  }
  if (variant.mime !== 'image/webp') {
    throw new MediaUploadError(415, 'النسخ المتجاوبة يجب أن تكون بصيغة WebP', 'invalid_variant_format');
  }
  if (Math.abs(variant.width - declaredWidth) > 1 || variant.width >= original.width) {
    throw new MediaUploadError(422, 'عرض النسخة لا يطابق المطلوب', 'invalid_variant_geometry');
  }
  const expectedHeight = (original.height * variant.width) / original.width;
  if (Math.abs(variant.height - expectedHeight) > Math.max(2, expectedHeight * 0.02)) {
    throw new MediaUploadError(422, 'نسبة أبعاد النسخة لا تطابق الصورة الأصلية', 'invalid_variant_geometry');
  }
}
