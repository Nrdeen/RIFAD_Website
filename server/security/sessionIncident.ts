import type { SessionRecord } from '../auth/sessions';

/** Short opaque ref for operator reports — never the full session id. */
export function sessionRef(sessionId: string): string {
  if (!sessionId || sessionId.length < 8) return 'invalid';
  return sessionId.slice(0, 8);
}

export function userRef(userId: string): string {
  if (!userId || userId.length < 8) return 'invalid';
  return userId.slice(0, 8);
}

/** Parse explicit execute allowlist from env (no prefix / display-name matching). */
export function parseSessionIncidentExecuteUserIds(
  raw: string | undefined
): ReadonlySet<string> {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) return new Set();
  const ids = trimmed
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return new Set(ids);
}

/**
 * Whether HTTP session-incident execute may target this user.
 * Requires an explicit allowlist; usr_synth_/usr_test_ prefixes grant nothing by themselves.
 */
export function isSessionIncidentExecuteTarget(
  user: { id?: string } | null | undefined,
  allowedUserIds: ReadonlySet<string>
): boolean {
  if (!user || allowedUserIds.size === 0) return false;
  const id = typeof user.id === 'string' ? user.id : '';
  return id.length > 0 && allowedUserIds.has(id);
}

/** @deprecated use isSessionIncidentExecuteTarget with allowlist — kept for rollback comparison */
export function isSyntheticIncidentUser(user: { id?: string; name?: string } | null | undefined): boolean {
  if (!user) return false;
  const id = typeof user.id === 'string' ? user.id : '';
  return id.startsWith('usr_synth_') || id.startsWith('usr_test_');
}

export interface SessionIncidentPreview {
  dryRun: true;
  targetUserRef: string;
  activeSessionCount: number;
  sessionRefs: string[];
  executeAllowlisted: boolean;
  executeAllowed: boolean;
}

export function previewUserSessionIncident(
  user: { id: string; name?: string },
  sessions: SessionRecord[],
  opts: {
    nowMs?: number;
    idleMs: number;
    absoluteCheck?: boolean;
    allowedExecuteUserIds?: ReadonlySet<string>;
    executeEnabled?: boolean;
  } = { idleMs: 0 }
): SessionIncidentPreview {
  const now = opts.nowMs ?? Date.now();
  const active = sessions.filter((s) => {
    if (s.userId !== user.id) return false;
    if (now >= s.expiresAt) return false;
    if (opts.idleMs > 0 && now - s.lastSeenAt >= opts.idleMs) return false;
    return true;
  });
  const allowlisted = isSessionIncidentExecuteTarget(
    user,
    opts.allowedExecuteUserIds ?? new Set()
  );
  const executeAllowed = Boolean(opts.executeEnabled && allowlisted);
  return {
    dryRun: true,
    targetUserRef: userRef(user.id),
    activeSessionCount: active.length,
    sessionRefs: active.map((s) => sessionRef(s.id)),
    executeAllowlisted: allowlisted,
    executeAllowed,
  };
}