import { isAccountDeletionWorkerEnabled } from './flags';

/** Active legal hold — blocks automated deletion even if worker flag is on. */
export function isPrivacyLegalHoldActive(env: NodeJS.ProcessEnv = process.env): boolean {
  return String(env.PRIVACY_LEGAL_HOLD || '').trim() === '1';
}

/**
 * Destructive deletion may run only on disposable synthetic databases in tests/rehearsal.
 * Production execution remains off unless mode is explicitly `synthetic` and hold is clear.
 */
export function isSyntheticDeletionExecutionEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return String(env.PRIVACY_DELETION_EXECUTION_MODE || '').trim() === 'synthetic';
}

export function canExecuteAccountDeletionEngine(env: NodeJS.ProcessEnv = process.env): boolean {
  if (isPrivacyLegalHoldActive(env)) return false;
  if (!isAccountDeletionWorkerEnabled(env)) return false;
  if (!isSyntheticDeletionExecutionEnabled(env)) return false;
  return true;
}