/** Account deletion async worker — off unless explicitly enabled (no live deletes by default). */
export function isAccountDeletionWorkerEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return String(env.PRIVACY_ACCOUNT_DELETION_WORKER || '').trim() === '1';
}