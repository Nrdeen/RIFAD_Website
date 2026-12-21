import type { AiConfig } from './types';

export const DEFAULT_AI_MODEL = 'gemini-4-hydrogen';
/** Owner-selected free-tier text model (customer + admin) — Gate B1 closure 006H. */
export const SELECTED_FREE_TIER_TEXT_MODEL = 'gemini-3.5-flash-lite';
/** Historical B1 admin primary SKU (evidence preserved; not selected default). */
export const HISTORICAL_B1_ADMIN_TEXT_MODEL = 'gemini-3.8-flash';
/** Recommended when `AI_ADMIN_MODEL` is unset under owner free-tier selection. */
export const RECOMMENDED_ADMIN_TEXT_MODEL = SELECTED_FREE_TIER_TEXT_MODEL;
/** Recommended customer text model (`AI_MODEL` override). */
export const RECOMMENDED_CUSTOMER_TEXT_MODEL = SELECTED_FREE_TIER_TEXT_MODEL;
/** Default shared global provider outbound/day when `AI_GLOBAL_DAILY_PROVIDER_QUOTA` unset (free tier). */
export const DEFAULT_SHARED_GLOBAL_DAILY_OUTBOUND = 450;
export const DEFAULT_STT_MODEL = 'gemini-3.5-transcribe';
export const DEFAULT_TTS_MODEL = 'gemini-3.8-flash-lite-tts';

const DEPRECATED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

function intFromEnv(value: string | undefined, fallback: number, min: number, max: number): number {
  if (!value || !value.trim()) return fallback;
  const parsed = Number(value.trim());
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    return fallback;
  }
  return parsed;
}

function sanitizeApiKey(raw: string | undefined): string {
  const key = (raw || '').trim();
  if (!key) return '';
  if (key === 'MY_GEMINI_API_KEY' || key.startsWith('REPLACE_WITH_')) {
    return '';
  }
  return key;
}

function resolveModel(raw: string | undefined): string {
  const model = (raw || '').trim();
  if (!model || DEPRECATED_MODELS.has(model)) {
    return DEFAULT_AI_MODEL;
  }
  return model;
}

function optionalIntFromEnv(
  value: string | undefined,
  min: number,
  max: number
): number | null {
  if (!value || !value.trim()) return null;
  const parsed = Number(value.trim());
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

function resolveProviderMode(
  raw: string | undefined,
  isProduction: boolean
): 'auto' | 'gemini' | 'mock' {
  const mode = (raw || '').trim().toLowerCase();
  if (mode === 'gemini' || mode === 'auto') {
    return mode;
  }
  if (mode === 'mock') {
    // Mock provider is strictly prohibited in production environments
    return isProduction ? 'gemini' : 'mock';
  }
  return isProduction ? 'gemini' : 'auto';
}

export function loadAiConfig(
  env: Record<string, string | undefined> = process.env,
  overrides: Partial<AiConfig> = {}
): AiConfig {
  const isProduction = (env.NODE_ENV || '').trim().toLowerCase() === 'production';
  const enabled = (env.AI_ASSISTANT_ENABLED || 'true').trim().toLowerCase() !== 'false';
  const allowGuestFlag = (env.AI_ALLOW_GUEST || '').trim().toLowerCase();
  const allowGuestAi =
    allowGuestFlag === 'true' ? true : allowGuestFlag === 'false' ? false : !isProduction;
  const geminiApiKey = sanitizeApiKey(env.GEMINI_API_KEY);
  const model = resolveModel(env.AI_MODEL);
  const adminRaw = (env.AI_ADMIN_MODEL || '').trim();
  const adminModel = adminRaw ? resolveModel(adminRaw) : model;
  const providerMode = resolveProviderMode(env.AI_PROVIDER, isProduction);

  const merged: AiConfig = {
    enabled,
    isProduction,
    allowGuestAi,
    geminiApiKey,
    model,
    adminModel,
    providerMode,
    maxMessageLength: intFromEnv(env.AI_MAX_MESSAGE_LENGTH, 600, 100, 2000),
    maxHistoryMessages: intFromEnv(env.AI_MAX_HISTORY_MESSAGES, 8, 0, 20),
    rateLimitPerMinute: intFromEnv(env.AI_RATE_LIMIT_PER_MIN, 10, 1, 120),
    dailyUserQuota: intFromEnv(env.AI_DAILY_USER_QUOTA, 30, 1, 500),
    dailyIpQuota: intFromEnv(env.AI_DAILY_IP_QUOTA, 20, 1, 500),
    globalDailyProviderQuota:
      optionalIntFromEnv(env.AI_GLOBAL_DAILY_PROVIDER_QUOTA, 1, 5_000_000) ??
      (env.AI_FREE_TIER_SHARED_QUOTA === 'true'
        ? DEFAULT_SHARED_GLOBAL_DAILY_OUTBOUND
        : null),
    timeoutMs: intFromEnv(env.AI_TIMEOUT_MS, 55_000, 1_000, 90_000),
    maxAttachmentsPerMessage: intFromEnv(env.AI_MAX_ATTACHMENTS, 4, 1, 6),
    maxImageBytes: intFromEnv(env.AI_MAX_IMAGE_BYTES, 5 * 1024 * 1024, 64 * 1024, 15 * 1024 * 1024),
    maxPdfBytes: intFromEnv(env.AI_MAX_PDF_BYTES, 10 * 1024 * 1024, 64 * 1024, 20 * 1024 * 1024),
    maxAudioBytes: intFromEnv(env.AI_MAX_AUDIO_BYTES, 8 * 1024 * 1024, 64 * 1024, 20 * 1024 * 1024),
    attachmentTtlMs: intFromEnv(env.AI_ATTACHMENT_TTL_MS, 24 * 60 * 60 * 1000, 60_000, 7 * 24 * 60 * 60 * 1000),
    ...overrides,
  };
  if (merged.isProduction && merged.providerMode === 'mock') {
    merged.providerMode = 'gemini';
  }
  return merged;
}
