import fs from 'node:fs';
import path from 'node:path';
import type { AiConfig } from './types';
import {
  GateBEvaluationBudgetController,
  ProviderEmergencyStopError,
  type OutboundKind,
} from './gateBEvaluationBudgetController';
import {
  SharedFreeTierQuotaExceededError,
  SharedFreeTierQuotaTracker,
  createSharedFreeTierQuotaTracker,
  loadSharedFreeTierQuotaLimits,
} from './sharedFreeTierQuota.ts';

export interface ProviderOutboundGuard {
  readonly budget: GateBEvaluationBudgetController;
  /** Set when `AI_FREE_TIER_SHARED_QUOTA=true` — counts every outbound before provider I/O. */
  readonly sharedQuota?: SharedFreeTierQuotaTracker;
  beforeOutbound(surface: 'customer' | 'admin', kind: OutboundKind): { commit: () => void; abort: () => void };
}

function emergencyStopActive(env: NodeJS.ProcessEnv, dataDir: string): boolean {
  if (env.MIRBAH_PROVIDER_EMERGENCY_STOP === 'true') return true;
  const file =
    env.MIRBAH_EMERGENCY_STOP_FILE?.trim() ||
    path.join(dataDir, '.real-ai-gate-b-stop');
  try {
    return fs.existsSync(file);
  } catch {
    return false;
  }
}

export function createProviderOutboundGuard(
  config: AiConfig,
  dataDir: string,
  env: NodeJS.ProcessEnv = process.env
): ProviderOutboundGuard {
  const evalEnabled = env.MIRBAH_GATE_B_EVAL_BUDGET_ENABLED === 'true';
  const maxCalls = Math.max(
    1,
    Number(env.MIRBAH_GATE_B_EVAL_MAX_OUTBOUND || 500) || 500
  );
  const stopFn = () => emergencyStopActive(env, dataDir);
  const budget = new GateBEvaluationBudgetController(
    { enabled: evalEnabled, maxOutboundCalls: maxCalls },
    stopFn
  );
  const sharedEnabled = env.AI_FREE_TIER_SHARED_QUOTA === 'true';
  const sharedQuota = sharedEnabled
    ? createSharedFreeTierQuotaTracker(
        dataDir,
        loadSharedFreeTierQuotaLimits(env as Record<string, string | undefined>)
      )
    : undefined;

  return {
    budget,
    sharedQuota,
    beforeOutbound(surface, kind) {
      if (stopFn()) {
        throw new ProviderEmergencyStopError('Provider emergency stop is active — outbound calls blocked.');
      }
      if (sharedQuota) {
        try {
          sharedQuota.reserveOutbound(surface, kind);
        } catch (e) {
          if (e instanceof SharedFreeTierQuotaExceededError) {
            throw e;
          }
          throw e;
        }
      }
      return budget.reserve(surface, kind);
    },
  };
}