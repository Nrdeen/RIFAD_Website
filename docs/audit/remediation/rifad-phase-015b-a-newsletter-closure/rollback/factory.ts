import type { AppConfig } from '../config';
import type { AppDatabase } from '../db/client';
import { JsonNewsletterCampaignStore } from './jsonStore';
import { PgNewsletterCampaignStore } from './pgStore';

export type NewsletterCampaignStore = JsonNewsletterCampaignStore | PgNewsletterCampaignStore;

export function createNewsletterCampaignStore(
  config: AppConfig,
  dataDir: string,
  pgDb?: AppDatabase
): NewsletterCampaignStore {
  if (config.storageBackend === 'postgres') {
    if (!pgDb) throw new Error('PostgreSQL newsletter store requires db');
    return new PgNewsletterCampaignStore(pgDb);
  }
  return new JsonNewsletterCampaignStore(dataDir);
}