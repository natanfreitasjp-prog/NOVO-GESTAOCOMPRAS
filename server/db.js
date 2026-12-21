import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { DB_FILE, ROOT } from './config.js';

export const db = new Database(DB_FILE);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(fs.readFileSync(path.join(ROOT, 'server', 'schema.sql'), 'utf8'));

const pad = (n) => String(n).padStart(2, '0');
export function nowStr(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
export function todayStr(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function addDays(dateStr, n) {
  const d = new Date(dateStr.slice(0, 10) + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return todayStr(d);
}
export function daysBetween(a, b) {
  const da = new Date(a.slice(0, 10) + 'T12:00:00');
  const dbb = new Date(b.slice(0, 10) + 'T12:00:00');
  return Math.round((dbb - da) / 86400000);
}

// Valores padrão (somente estrutura, nunca registros fictícios)
function seedDefaults() {
  const hasPrio = db.prepare('SELECT COUNT(*) c FROM priorities').get().c;
  if (!hasPrio) {
    const ins = db.prepare('INSERT INTO priorities(key,label,color,weight,sort) VALUES (?,?,?,?,?)');
    ins.run('baixa', 'Baixa', '#64748b', 1, 1);
    ins.run('media', 'Média', '#3b82f6', 1.5, 2);
    ins.run('alta', 'Alta', '#f59e0b', 2, 3);
    ins.run('urgente', 'Urgente', '#ef4444', 3, 4);
  }
  const hasCat = db.prepare('SELECT COUNT(*) c FROM categories').get().c;
  if (!hasCat) {
    const ins = db.prepare('INSERT INTO categories(name,color,complexity) VALUES (?,?,?)');
    [
      ['Cotação', '#6366f1', 2], ['Emissão de pedido', '#0ea5e9', 2], ['Follow-up', '#14b8a6', 1],
      ['Locação', '#f97316', 2], ['Contratação de serviço', '#a855f7', 3], ['Frete', '#84cc16', 2],
      ['Documento fiscal', '#ec4899', 2], ['Análise de propostas', '#8b5cf6', 3], ['Administrativo', '#64748b', 1],
    ].forEach((c) => ins.run(...c));
  }
  const defaults = {
    'alert.task_due_days': '2',
    'alert.po_stale_days': '7',
    'alert.po_delivery_days': '3',
    'alert.rental_due_days': '7',
    'alert.rental_stale_days': '15',
    'alert.service_contract_days': '15',
    'alert.fiscal_pending_days': '3',
    'alert.doc_stale_days': '5',
    'alert.task_stale_days': '5',
    'alert.freight_stale_days': '3',
  };
  const ins = db.prepare('INSERT OR IGNORE INTO settings(key,value) VALUES (?,?)');
  for (const [k, v] of Object.entries(defaults)) ins.run(k, v);
}
seedDefaults();

export function getSetting(key, fallback) {
  const r = db.prepare('SELECT value FROM settings WHERE key=?').get(key);
  return r ? r.value : fallback;
}
export function getNumSetting(key, fallback) {
  const v = Number(getSetting(key, fallback));
  return Number.isFinite(v) ? v : fallback;
}
