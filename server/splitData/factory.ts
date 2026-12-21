import type { AppConfig } from '../config';
import type { AppDatabase } from '../db/client';
import { JsonInquiryStore } from './jsonInquiryStore';
import { JsonNewsletterStore } from './jsonNewsletterStore';
import { PostgresInquiryStore } from './postgresInquiryStore';
import { PostgresNewsletterStore } from './postgresNewsletterStore';
import type { InquiryStore, NewsletterStore } from './types';

export interface SplitDataStores {
  inquiryStore: InquiryStore;
  newsletterStore: NewsletterStore;
  splitBackend: 'json' | 'postgres';
}

export function createSplitDataStores(
  config: AppConfig,
  dataDir: string,
  db?: AppDatabase
): SplitDataStores {
  const usePostgres = config.storageBackend === 'postgres';
  if (usePostgres) {
    if (!db) {
      throw new Error('PostgreSQL split-data stores require an AppDatabase instance.');
    }
    return {
      splitBackend: 'postgres',
      inquiryStore: new PostgresInquiryStore(db),
      newsletterStore: new PostgresNewsletterStore(db),
    };
  }
  return {
    splitBackend: 'json',
    inquiryStore: new JsonInquiryStore(dataDir),
    newsletterStore: new JsonNewsletterStore(dataDir),
  };
}