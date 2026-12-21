import { getCsrfToken } from './api';

async function enterpriseFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers || {});
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const csrf = getCsrfToken();
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method) && csrf && !headers.has('x-csrf-token')) {
    headers.set('x-csrf-token', csrf);
  }
  const res = await fetch(path, { ...init, method, credentials: 'include', headers });
  if (!res.ok) {
    let body: { error?: string; code?: string } = {};
    try {
      body = (await res.json()) as typeof body;
    } catch {
      /* empty */
    }
    throw new Error(body.error || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export interface EnterpriseStaffRow {
  userId: string;
  staffRole: string;
  status: string;
  ownerProtected: boolean;
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  invitedAt?: string;
  updatedAt: string;
}

export const adminEnterpriseApi = {
  me: () =>
    enterpriseFetch<{ userId: string; staffRole: string; permissions: string[] }>(
      '/api/v1/admin/enterprise/me'
    ),
  listRoles: () =>
    enterpriseFetch<{ roles: Array<{ id: string; permissions: string[] | ['*'] }> }>(
      '/api/v1/admin/enterprise/roles'
    ),
  listStaff: () => enterpriseFetch<{ staff: EnterpriseStaffRow[] }>('/api/v1/admin/enterprise/staff'),
  provisionStaff: (body: {
    userId: string;
    staffRole: string;
    ownerProtected?: boolean;
    mustChangePassword?: boolean;
  }) =>
    enterpriseFetch<{ staff: EnterpriseStaffRow }>('/api/v1/admin/enterprise/staff', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateStaff: (userId: string, body: { staffRole?: string; status?: string }) =>
    enterpriseFetch<{ staff: EnterpriseStaffRow }>(`/api/v1/admin/enterprise/staff/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  listAudit: () => enterpriseFetch<{ events: Array<Record<string, unknown>> }>('/api/v1/admin/enterprise/audit'),
  listSessions: (userId: string) =>
    enterpriseFetch<{ sessions: Array<{ id: string; lastSeenAt: string; expiresAt: string }> }>(
      `/api/v1/admin/enterprise/sessions/${encodeURIComponent(userId)}`
    ),
  revokeAllSessions: (userId: string) =>
    enterpriseFetch<{ revokedCount: number }>(
      `/api/v1/admin/enterprise/sessions/${encodeURIComponent(userId)}/revoke-all`,
      { method: 'POST', body: '{}' }
    ),
  resetStaffPassword: (userId: string, newPassword: string) =>
    enterpriseFetch<{ ok: boolean; mustChangePassword: boolean }>(
      `/api/v1/admin/enterprise/staff/${encodeURIComponent(userId)}/reset-password`,
      { method: 'POST', body: JSON.stringify({ newPassword }) }
    ),
  transferOwnership: (targetUserId: string, totpToken?: string) =>
    enterpriseFetch<{ ok: boolean; fromUserId: string; toUserId: string }>(
      '/api/v1/admin/enterprise/ownership/transfer',
      { method: 'POST', body: JSON.stringify({ targetUserId, totpToken: totpToken || '' }) }
    ),
  mfaSetup: () =>
    enterpriseFetch<{ otpauthUrl: string; secretForSyntheticTestOnly?: string }>(
      '/api/v1/admin/enterprise/mfa/setup',
      { method: 'POST', body: '{}' }
    ),
  mfaVerify: (token: string) =>
    enterpriseFetch<{ ok: boolean; recoveryCodes: string[] }>('/api/v1/admin/enterprise/mfa/verify', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
};