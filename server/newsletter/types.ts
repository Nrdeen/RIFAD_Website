export const NEWSLETTER_POLICY_VERSION = 'rifad-newsletter-2025-12';

export type SubscriberStatus =
  | 'pending'
  | 'active'
  | 'unsubscribed'
  | 'bounced'
  | 'suppressed';

export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'cancelled' | 'failed';

export type SendJobStatus = 'pending' | 'claimed' | 'sent' | 'failed' | 'dead' | 'cancelled' | 'skipped';

export type DeliveryStatus = 'queued' | 'sent' | 'failed' | 'skipped';

export type TokenPurpose = 'confirm' | 'unsubscribe';

export interface NewsletterSubscriberRow {
  email: string;
  userId: string | null;
  source: string;
  status: SubscriberStatus;
  subscribedAt: string;
  consentAt: string;
  policyVersion: string;
  confirmedAt: string | null;
  unsubscribedAt: string | null;
  updatedAt: string;
}

export interface ConsentEventRow {
  id: string;
  email: string;
  userId: string | null;
  action: string;
  policyVersion: string;
  source: string | null;
  recordedAt: string;
}

export interface ActionTokenRow {
  tokenHash: string;
  email: string;
  purpose: TokenPurpose;
  expiresAt: string;
  consumedAt: string | null;
  createdAt: string;
}

export interface NewsletterTemplateRow {
  id: string;
  name: string;
  locale: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  direction: 'rtl' | 'ltr';
  updatedAt: string;
  createdAt: string;
}

export interface NewsletterCampaignRow {
  id: string;
  name: string;
  status: CampaignStatus;
  templateId: string | null;
  subjectAr: string;
  subjectEn: string;
  htmlAr: string;
  htmlEn: string;
  textAr: string;
  textEn: string;
  recipientFilter: { status?: SubscriberStatus[]; source?: string };
  scheduledAt: string | null;
  sendConfirmedAt: string | null;
  sendConfirmedBy: string | null;
  sendConfirmedVersion: number | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  sentAt: string | null;
}

export interface SendJobRow {
  id: string;
  campaignId: string;
  email: string;
  status: SendJobStatus;
  attemptNo: number;
  nextAttemptAt: string;
  claimedAt: string | null;
  claimedBy: string | null;
  idempotencyKey: string;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryAttemptRow {
  id: string;
  campaignId: string;
  email: string;
  status: DeliveryStatus;
  attemptNo: number;
  errorCode: string | null;
  idempotencyKey: string;
  createdAt: string;
  completedAt: string | null;
}

export interface PublicSubscribeInput {
  email: string;
  source: string;
  consent: boolean;
  policyVersion: string;
  userId: string | null;
  websiteHp?: string;
}

export interface PublicSubscribeResult {
  ok: true;
  state: 'pending_confirmation' | 'already_active' | 'reactivated_pending';
  email: string;
}