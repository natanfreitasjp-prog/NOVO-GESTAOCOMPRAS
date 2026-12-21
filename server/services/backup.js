import fs from 'node:fs';
import path from 'node:path';
import { db } from '../db.js';
import { BACKUP_DIR, IS_DEMO } from '../config.js';

export async function createBackup() {
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
  const file = path.join(BACKUP_DIR, `${IS_DEMO ? 'demo' : 'central'}-${stamp}.db`);
  await db.backup(file);
  // mantém os 30 backups mais recentes
  const all = listBackups();
  for (const b of all.slice(30)) fs.rmSync(b.path, { force: true });
  return file;
}

export function listBackups() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.db')).map((name) => {
    const p = path.join(BACKUP_DIR, name);
    const st = fs.statSync(p);
    return { name, path: p, size: st.size, created_at: st.mtime.toISOString() };
  }).sort((a, b) => b.created_at.localeCompare(a.created_at)).map(({ path: p, ...rest }) => ({ ...rest, path: p }));
}
