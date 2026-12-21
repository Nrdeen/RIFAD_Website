export type InquiryKind = 'contact' | 'service_request';
export type InquiryStatus = 'new' | 'in_progress' | 'resolved';

export interface InquiryRecord {
  kind: InquiryKind;
  referenceId: string;
  userId: string | null;
  name: string | null;
  email: string | null;
  contact: string | null;
  category: string | null;
  topic: string | null;
  region: string | null;
  preferredReply: string | null;
  message: string | null;
  serviceType: string | null;
  phone: string | null;
  details: string | null;
  status: InquiryStatus;
  adminNote: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  receivedAt: string;
}

export interface NewsletterSubscriber {
  email: string;
  source: string;
  subscribedAt: string;
}

export interface InquiryStore {
  readonly backend: 'json' | 'postgres';
  listAll(): Promise<InquiryRecord[]>;
  append(record: Record<string, unknown>): Promise<void>;
  updateByReferenceId(
    referenceId: string,
    patch: { status: InquiryStatus; adminNote: string | null; reviewedByName: string; reviewedAt: string }
  ): Promise<InquiryRecord | null>;
  findRecentDuplicateContact(params: {
    sender: string;
    message: string;
    withinMs: number;
    nowMs: number;
  }): Promise<boolean>;
}

export interface NewsletterStore {
  readonly backend: 'json' | 'postgres';
  listAll(): Promise<NewsletterSubscriber[]>;
  subscribe(record: NewsletterSubscriber): Promise<'created' | 'exists'>;
}