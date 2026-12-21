import fs from 'node:fs';
import path from 'node:path';

const SAFE_ID = /^[a-f0-9]{20,40}$/;

export class AdminReportArtifactStore {
  constructor(private readonly rootDir: string) {}

  jobDir(jobId: string): string {
    if (!SAFE_ID.test(jobId)) throw new Error('invalid_report_job_id');
    return path.join(this.rootDir, jobId);
  }

  artifactPath(jobId: string, format: 'pdf' | 'xlsx' | 'csv'): string {
    const ext = format === 'xlsx' ? 'xlsx' : format;
    return path.join(this.jobDir(jobId), `report.${ext}`);
  }

  ensureRoot(): void {
    fs.mkdirSync(this.rootDir, { recursive: true });
  }

  deleteJobArtifacts(jobId: string): void {
    const dir = this.jobDir(jobId);
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }

  readStream(jobId: string, format: 'pdf' | 'xlsx' | 'csv') {
    const p = this.artifactPath(jobId, format);
    if (!fs.existsSync(p)) return null;
    const resolved = path.resolve(p);
    const root = path.resolve(this.rootDir);
    if (!resolved.startsWith(root + path.sep)) return null;
    return { path: resolved, stream: fs.createReadStream(resolved) };
  }
}