/**
 * Preload hook for `tsx --import` so integration PG tests use isolated PG17 harness env.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function applyEnvFile(filePath: string): boolean {
  if (!fs.existsSync(filePath)) return false;
  const text = fs.readFileSync(filePath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
  return true;
}

function discoverIsolatedPgEnvPath(): string | null {
  if (process.env.MIRBAH_PG_ISOLATED_ENV) {
    const p = path.resolve(process.env.MIRBAH_PG_ISOLATED_ENV);
    if (fs.existsSync(p)) return p;
  }
  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const manifestPaths = [
    path.join(projectRoot, 'docs/audit/remediation/phase-03c/harness-manifest.json'),
    path.join(projectRoot, 'docs/audit/remediation/phase-03b/harness-manifest.json'),
  ];
  for (const mp of manifestPaths) {
    if (!fs.existsSync(mp)) continue;
    try {
      const manifest = JSON.parse(fs.readFileSync(mp, 'utf8')) as { envFile?: string };
      if (manifest.envFile && fs.existsSync(manifest.envFile)) return manifest.envFile;
    } catch {
      // ignore
    }
  }
  const tmp = os.tmpdir();
  try {
    const candidates: { mtime: number; path: string }[] = [];
    for (const name of fs.readdirSync(tmp)) {
      if (!name.startsWith('mirbah-pg17-')) continue;
      const candidate = path.join(tmp, name, 'mirbah-pg-isolated.env');
      if (!fs.existsSync(candidate)) continue;
      try {
        candidates.push({ mtime: fs.statSync(candidate).mtimeMs, path: candidate });
      } catch {
        candidates.push({ mtime: 0, path: candidate });
      }
    }
    candidates.sort((a, b) => b.mtime - a.mtime);
    if (candidates[0]) return candidates[0].path;
  } catch {
    // ignore
  }
  return null;
}

const isolated = discoverIsolatedPgEnvPath();
if (isolated) {
  applyEnvFile(isolated);
  process.env.MIRBAH_PG_ISOLATED_ENV_LOADED = isolated;
}