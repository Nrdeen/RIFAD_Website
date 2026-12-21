import { GoogleGenAI } from '@google/genai';
import type { AdminGeminiTransport } from './admin/adminGeminiAdapter';
import type { AiConfig } from './types';
import type { ProviderOutboundGuard } from './providerOutboundGuard';
import type { OutboundKind } from './gateBEvaluationBudgetController';
import { applyOutboundPrivacyGate } from '../privacy/outboundPrivacyGate';

type GenerateContentResult = {
  text?: string;
  functionCalls?: Array<{ id?: string; name: string; args?: Record<string, unknown> }>;
};

function wrapGenerateContent(
  inner: (req: unknown) => Promise<GenerateContentResult>,
  guard: ProviderOutboundGuard,
  surface: 'customer' | 'admin',
  kind: OutboundKind
): (req: unknown) => Promise<GenerateContentResult> {
  return async (req: unknown) => {
    const slot = guard.beforeOutbound(surface, kind);
    try {
      const sanitizedReq = applyOutboundPrivacyGate(req);
      const result = await inner(sanitizedReq);
      slot.commit();
      return result;
    } catch (e) {
      slot.abort();
      throw e;
    }
  };
}

export function createGoogleGenAiClient(config: AiConfig, clientOverride?: GoogleGenAI): GoogleGenAI {
  if (clientOverride) return clientOverride;
  if (!config.geminiApiKey) {
    throw new Error('Gemini client requires GEMINI_API_KEY or clientOverride.');
  }
  return new GoogleGenAI({
    apiKey: config.geminiApiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

/** Shared admin transport — same client factory as customer; tools/scopes differ in AdminGeminiAdapter. */
export function createAdminGeminiTransport(
  config: AiConfig,
  guard: ProviderOutboundGuard,
  clientOverride?: GoogleGenAI
): AdminGeminiTransport {
  const client = createGoogleGenAiClient(config, clientOverride);
  return {
    models: {
      generateContent: wrapGenerateContent(
        async (req) =>
          (await client.models.generateContent(
            req as Parameters<typeof client.models.generateContent>[0]
          )) as GenerateContentResult,
        guard,
        'admin',
        'admin_generateContent'
      ),
    },
  };
}

export function wrapCustomerGeminiClient(
  client: GoogleGenAI,
  guard: ProviderOutboundGuard
): GoogleGenAI {
  const models = client.models;
  const proxy = new Proxy(models, {
    get(target, prop, receiver) {
      if (prop === 'generateContent') {
        return wrapGenerateContent(
          async (req) =>
            (await Reflect.get(target, 'generateContent', receiver).call(
              target,
              req as Parameters<typeof models.generateContent>[0]
            )) as GenerateContentResult,
          guard,
          'customer',
          'generateContent'
        );
      }
      if (prop === 'generateContentStream') {
        return wrapGenerateContent(
          async (req) =>
            (await Reflect.get(target, 'generateContentStream', receiver).call(
              target,
              req as Parameters<typeof models.generateContentStream>[0]
            )) as GenerateContentResult,
          guard,
          'customer',
          'generateContentStream'
        );
      }
      return Reflect.get(target, prop, receiver);
    },
  });
  return new Proxy(client, {
    get(target, prop, receiver) {
      if (prop === 'models') return proxy;
      return Reflect.get(target, prop, receiver);
    },
  }) as GoogleGenAI;
}