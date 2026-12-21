import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { MonitoringNotification } from './monitoringTypes';

export class AdminMonitoringNotificationStore {
  private readonly filePath: string;
  private readonly records = new Map<string, MonitoringNotification>();

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'admin-monitoring-notifications.json');
    this.load();
  }

  private load() {
    if (!fs.existsSync(this.filePath)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (Array.isArray(parsed)) {
        for (const n of parsed) {
          if (n?.id) this.records.set(n.id, n as MonitoringNotification);
        }
      }
    } catch {
      // ignore
    }
  }

  private flush() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify([...this.records.values()], null, 2), 'utf8');
  }

  push(input: Omit<MonitoringNotification, 'id' | 'createdAt' | 'readAt'>): MonitoringNotification | null {
    if ([...this.records.values()].some((n) => n.dedupeKey === input.dedupeKey)) return null;
    const rec: MonitoringNotification = {
      ...input,
      id: `mnn_${crypto.randomUUID().replace(/-/g, '')}`,
      createdAt: new Date().toISOString(),
      readAt: null,
    };
    this.records.set(rec.id, rec);
    this.flush();
    return rec;
  }

  list(ownerKey: string, limit = 40): MonitoringNotification[] {
    return [...this.records.values()]
      .filter((n) => n.ownerKey === ownerKey)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  markRead(ownerKey: string, id: string): boolean {
    const n = this.records.get(id);
    if (!n || n.ownerKey !== ownerKey) return false;
    n.readAt = new Date().toISOString();
    this.flush();
    return true;
  }
}