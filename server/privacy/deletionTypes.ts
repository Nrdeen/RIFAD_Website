export const DELETION_REQUEST_STATUSES = [
  'submitted',
  'verification',
  'pending_review',
  'approved',
  'rejected',
  'cancelled',
  'scheduled',
  'processing',
  'completed',
  'failed',
] as const;

export type DeletionRequestStatus = (typeof DELETION_REQUEST_STATUSES)[number];

export interface DeletionRequestAuditEntry {
  at: string;
  actorType: 'user' | 'admin' | 'system';
  actorId?: string;
  action: string;
  fromStatus?: DeletionRequestStatus;
  toStatus?: DeletionRequestStatus;
  note?: string;
}

export interface PrivacyDeletionRequestRecord {
  id: string;
  userId: string;
  idempotencyKey: string;
  status: DeletionRequestStatus;
  reason?: string;
  scheduledFor?: string | null;
  createdAt: string;
  updatedAt: string;
  audit: DeletionRequestAuditEntry[];
}

const TERMINAL: DeletionRequestStatus[] = ['rejected', 'cancelled', 'completed', 'failed'];

export function isTerminalDeletionStatus(status: DeletionRequestStatus): boolean {
  return TERMINAL.includes(status);
}

const ALLOWED_TRANSITIONS: Record<DeletionRequestStatus, DeletionRequestStatus[]> = {
  submitted: ['verification', 'cancelled'],
  verification: ['pending_review', 'cancelled', 'failed'],
  pending_review: ['approved', 'rejected', 'cancelled'],
  approved: ['scheduled', 'cancelled'],
  rejected: [],
  cancelled: [],
  scheduled: ['processing', 'cancelled'],
  processing: ['completed', 'failed'],
  completed: [],
  failed: ['pending_review'],
};

export function canTransitionDeletionStatus(
  from: DeletionRequestStatus,
  to: DeletionRequestStatus
): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}