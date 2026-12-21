import type { MarketplaceRepository } from '../repositories/types';
import { canExecuteAccountDeletionEngine } from './legalHold';
import type { PrivacyDeletionRequestStore } from './deletionRequestStore';

export interface DeletionEngineResult {
  ok: boolean;
  code: string;
  anonymizedUserId?: string;
}

/**
 * Synthetic-only account erasure rehearsal. Does not run in production configuration.
 */
export async function runSyntheticAccountDeletion(input: {
  env?: NodeJS.ProcessEnv;
  repo: MarketplaceRepository;
  store: PrivacyDeletionRequestStore;
  requestId: string;
  adminId?: string;
}): Promise<DeletionEngineResult> {
  const env = input.env ?? process.env;
  if (!canExecuteAccountDeletionEngine(env)) {
    return { ok: false, code: 'deletion_execution_blocked' };
  }
  const req = input.store.getById(input.requestId);
  if (!req) return { ok: false, code: 'request_not_found' };
  if (req.status !== 'scheduled' && req.status !== 'processing') {
    return { ok: false, code: 'request_not_ready' };
  }

  input.store.transition({
    id: req.id,
    toStatus: 'processing',
    actorType: 'system',
    note: 'synthetic_engine_start',
  });

  const user = await input.repo.findUserById(req.userId);
  if (!user) {
    input.store.transition({
      id: req.id,
      toStatus: 'failed',
      actorType: 'system',
      note: 'user_missing',
    });
    return { ok: false, code: 'user_not_found' };
  }

  const anonymizedLabel = `deleted_${req.userId.slice(0, 8)}`;
  try {
    if (typeof (input.repo as { suspendUser?: unknown }).suspendUser === 'function') {
      await (input.repo as { suspendUser: (a: unknown, id: string, reason: string) => Promise<unknown> }).suspendUser(
        { id: input.adminId || 'system', role: 'admin' },
        req.userId,
        'privacy_synthetic_deletion'
      );
    }
  } catch {
    // suspend optional in minimal synthetic stores
  }

  input.store.transition({
    id: req.id,
    toStatus: 'completed',
    actorType: 'system',
    note: `synthetic_anonymize:${anonymizedLabel}`,
  });

  return { ok: true, code: 'completed', anonymizedUserId: anonymizedLabel };
}