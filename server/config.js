import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');

// Carrega .env simples (KEY=VALUE) se existir
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

process.env.TZ = process.env.TZ || 'America/Sao_Paulo';

export const APP_ENV = process.env.APP_ENV === 'demo' ? 'demo' : 'producao';
export const IS_DEMO = APP_ENV === 'demo';
export const DATA_DIR = path.resolve(ROOT, process.env.DATA_DIR || 'data');
export const DB_FILE = path.join(DATA_DIR, IS_DEMO ? 'demo.db' : 'central.db');
export const UPLOAD_DIR = path.join(DATA_DIR, IS_DEMO ? 'uploads-demo' : 'uploads');
export const BACKUP_DIR = path.join(DATA_DIR, 'backups');
export const PORT = Number(process.env.PORT || 3001);
export const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB || 25);

for (const d of [DATA_DIR, UPLOAD_DIR, BACKUP_DIR]) fs.mkdirSync(d, { recursive: true });

// Segredo JWT: usa variável de ambiente ou gera e persiste um aleatório
function loadSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const f = path.join(DATA_DIR, '.jwt-secret');
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(48).toString('hex'), { mode: 0o600 });
  return fs.readFileSync(f, 'utf8').trim();
}
export const JWT_SECRET = loadSecret();
