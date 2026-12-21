import { Type } from '@google/genai';
import type { MarketplaceRepository } from '../../repositories/types';
import { executeAdminTool, ADMIN_READ_ONLY_TOOLS } from './adminTools';
import type { AdminAiProvider, AdminAiProviderInput, AdminAiProviderOutput, AdminAiToolId } from './types';

export type AdminGeminiTransport = {
  models: {
    generateContent(req: unknown): Promise<{
      text?: string;
      functionCalls?: Array<{ id?: string; name: string; args?: Record<string, unknown> }>;
    }>;
  };
};

const DECLARATIONS = ADMIN_READ_ONLY_TOOLS.map((name) => ({
  name,
  description: `Admin read-only: ${name}`,
  parameters: { type: Type.OBJECT, properties: { query: { type: Type.STRING } } },
}));

/** Admin tool orchestration via injected Gemini transport (mocked in tests). */
export class AdminGeminiAdapter implements AdminAiProvider {
  readonly name = 'gemini' as const;

  constructor(
    private readonly repo: MarketplaceRepository,
    private readonly transport: AdminGeminiTransport,
    private readonly model: string
  ) {}

  async generateReply(input: AdminAiProviderInput): Promise<AdminAiProviderOutput> {
    const first = await this.transport.models.generateContent({
      model: this.model,
      contents: [{ role: 'user', parts: [{ text: input.userMessage }] }],
      config: { tools: [{ functionDeclarations: DECLARATIONS }] },
    });
    const calls = first.functionCalls || [];
    const toolPayloads: unknown[] = [];
    for (const fc of calls) {
      const tool = fc.name as AdminAiToolId;
      if (!ADMIN_READ_ONLY_TOOLS.includes(tool)) continue;
      toolPayloads.push(await executeAdminTool(this.repo, tool, fc.args || {}, input.snapshot));
    }
    if (calls.length > 0) {
      const second = await this.transport.models.generateContent({
        model: this.model,
        contents: [
          { role: 'user', parts: [{ text: input.userMessage }] },
          { role: 'user', parts: [{ text: JSON.stringify(toolPayloads).slice(0, 6000) }] },
        ],
      });
      return {
        provider: 'gemini',
        text: (second.text || '').trim() || 'تم تجميع المؤشرات الإدارية.',
        snapshot: input.snapshot,
      };
    }
    return {
      provider: 'gemini',
      text: (first.text || '').trim() || 'تم تجميع المؤشرات الإدارية.',
      snapshot: input.snapshot,
    };
  }
}