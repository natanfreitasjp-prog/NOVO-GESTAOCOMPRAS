import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { db, nowStr, todayStr } from '../db.js';
import { requireCoord, bad, notFound, forbid } from '../auth.js';
import { audit, auditDiff } from '../services/audit.js';
import { UPLOAD_DIR, MAX_UPLOAD_MB, APP_ENV } from '../config.js';
import { MODULES, ENTITY_TO_MODULE, TASK_STATUSES, PLANNED_KINDS, moduleTitle } from '../modules.js';
import { channelStatus } from '../integrations/channels.js';
import { sankhyaStatus, sankhyaTestConnection } from '../integrations/sankhya.js';
import { createBackup, listBackups } from '../services/backup.js';
import { runAutomations } from '../services/automation.js';

// ---------- Metadados para a interface ----------
export const meta = Router();
meta.get('/', (req, res) => {
  res.json({
    environment: APP_ENV,
    modules: MODULES,
    taskStatuses: TASK_STATUSES,
    plannedKinds: PLANNED_KINDS,
    priorities: db.prepare('SELECT * FROM priorities ORDER BY sort').all(),
    categories: db.prepare('SELECT * FROM categories ORDER BY name').all(),
    settings: Object.fromEntries(db.prepare('SELECT key, value FROM settings').all().map((s) => [s.key, s.value])),
    maxUploadMb: MAX_UPLOAD_MB,
  });
});

// ---------- Configurações (coordenador) ----------
export const settings = Router();
settings.put('/', requireCoord, (req, res) => {
  const up = db.prepare('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  for (const [k, v] of Object.entries(req.body || {})) {
    if (!/^alert\.[a-z_]+$/.test(k)) continue;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > 365) bad(`Valor inválido para ${k}`);
    const old = db.prepare('SELECT value FROM settings WHERE key=?').get(k)?.value;
    up.run(k, String(n));
    if (old !== String(n)) audit('settings', null, req.user.id, 'alteracao', k, old, n);
  }
  res.json({ ok: true });
});
settings.post('/categories', requireCoord, (req, res) => {
  const { name, color, complexity } = req.body || {};
  if (!name?.trim()) bad('Informe o nome');
  try {
    const info = db.prepare('INSERT INTO categories(name,color,complexity) VALUES (?,?,?)').run(name.trim(), color || '#6366f1', Number(complexity) || 2);
    audit('category', info.lastInsertRowid, req.user.id, 'criacao', null, null, name.trim());
  } catch { bad('Categoria já existe'); }
  res.status(201).json({ ok: true });
});
settings.put('/categories/:id', requireCoord, (req, res) => {
  const before = db.prepare('SELECT * FROM categories WHERE id=?').get(req.params.id);
  if (!before) notFound();
  const patch = {};
  for (const k of ['name', 'color', 'complexity', 'active']) if (k in req.body) patch[k] = k === 'active' ? (req.body[k] ? 1 : 0) : req.body[k];
  db.prepare(`UPDATE categories SET ${Object.keys(patch).map((k) => `${k}=@${k}`).join(',')} WHERE id=@id`).run({ ...patch, id: before.id });
  auditDiff('category', before.id, req.user.id, before, patch);
  res.json({ ok: true });
});
settings.put('/priorities/:key', requireCoord, (req, res) => {
  const before = db.prepare('SELECT * FROM priorities WHERE key=?').get(req.params.key);
  if (!before) notFound();
  const patch = {};
  for (const k of ['label', 'color', 'weight']) if (k in req.body) patch[k] = req.body[k];
  if ('weight' in patch && !(Number(patch.weight) > 0)) bad('Peso inválido');
  db.prepare(`UPDATE priorities SET ${Object.keys(patch).map((k) => `${k}=@${k}`).join(',')} WHERE key=@key`).run({ ...patch, key: before.key });
  auditDiff('priority', null, req.user.id, before, patch);
  res.json({ ok: true });
});

// ---------- Metas ----------
export const goals = Router();
const METRICS = ['taxa_conclusao', 'cumprimento_prazo', 'tarefas_concluidas', 'max_atrasadas'];
goals.get('/', (req, res) => {
  const rows = db.prepare(`SELECT g.*, u.name user_name FROM goals g LEFT JOIN users u ON u.id=g.user_id
    WHERE (? = 1 OR g.user_id=? OR g.user_id IS NULL) ORDER BY g.id DESC`).all(req.isCoord ? 1 : 0, req.user.id);
  res.json(rows);
});
goals.post('/', requireCoord, (req, res) => {
  const b = req.body || {};
  if (!METRICS.includes(b.metric)) bad('Indicador inválido');
  if (!(Number(b.target) >= 0)) bad('Meta inválida');
  const info = db.prepare('INSERT INTO goals(user_id,metric,target,period,description,created_by,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(b.user_id || null, b.metric, Number(b.target), b.period || 'mes', b.description || null, req.user.id, nowStr());
  audit('goal', info.lastInsertRowid, req.user.id, 'criacao', b.metric, null, b.target);
  res.status(201).json({ ok: true });
});
goals.delete('/:id', requireCoord, (req, res) => {
  db.prepare('DELETE FROM goals WHERE id=?').run(req.params.id);
  audit('goal', Number(req.params.id), req.user.id, 'exclusao');
  res.json({ ok: true });
});

// ---------- Notificações ----------
export const notifications = Router();
notifications.get('/', (req, res) => {
  const rows = db.prepare(`SELECT * FROM notifications WHERE user_id=? ${req.query.unread === '1' ? 'AND read_at IS NULL' : ''} ORDER BY id DESC LIMIT 200`).all(req.user.id);
  const unread = db.prepare('SELECT COUNT(*) c FROM notifications WHERE user_id=? AND read_at IS NULL').get(req.user.id).c;
  res.json({ rows, unread });
});
notifications.post('/:id/read', (req, res) => {
  db.prepare('UPDATE notifications SET read_at=? WHERE id=? AND user_id=?').run(nowStr(), req.params.id, req.user.id);
  res.json({ ok: true });
});
notifications.post('/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL').run(nowStr(), req.user.id);
  res.json({ ok: true });
});

// ---------- Anexos ----------
export const attachments = Router();
const ENTITIES = new Set(['task', 'project', ...Object.values(MODULES).map((m) => m.entity)]);
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(file.originalname).slice(0, 10)}`),
  }),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
});
function entityExists(type, id) {
  if (type === 'task') return db.prepare('SELECT * FROM tasks WHERE id=?').get(id);
  if (type === 'project') return db.prepare('SELECT * FROM projects WHERE id=?').get(id);
  const mod = ENTITY_TO_MODULE[type];
  return mod ? db.prepare(`SELECT * FROM ${mod.table} WHERE id=?`).get(id) : null;
}
function canTouch(req, type, row) {
  if (req.isCoord) return true;
  if (type === 'task') return row.assignee_id === req.user.id || row.creator_id === req.user.id;
  if (type === 'project') return true;
  const mod = ENTITY_TO_MODULE[type];
  return row[mod.ownerField] === req.user.id || row.created_by === req.user.id;
}
attachments.post('/:entity/:id', upload.array('files', 10), (req, res) => {
  const { entity, id } = req.params;
  const cleanup = () => (req.files || []).forEach((f) => fs.rm(f.path, () => {}));
  if (!ENTITIES.has(entity)) { cleanup(); bad('Tipo inválido'); }
  const row = entityExists(entity, id);
  if (!row) { cleanup(); notFound(); }
  if (!canTouch(req, entity, row)) { cleanup(); forbid(); }
  const ins = db.prepare('INSERT INTO attachments(entity_type,entity_id,original_name,stored_name,mime,size,user_id,created_at) VALUES (?,?,?,?,?,?,?,?)');
  for (const f of req.files || []) {
    const name = Buffer.from(f.originalname, 'latin1').toString('utf8');
    ins.run(entity, id, name, f.filename, f.mimetype, f.size, req.user.id, nowStr());
    audit(entity, Number(id), req.user.id, 'anexo', 'Anexo', null, name);
  }
  res.status(201).json({ ok: true, count: (req.files || []).length });
});
attachments.get('/:id/download', (req, res) => {
  const a = db.prepare('SELECT * FROM attachments WHERE id=?').get(req.params.id);
  if (!a) notFound();
  const row = entityExists(a.entity_type, a.entity_id);
  if (a.entity_type === 'task' && row && !canTouch(req, 'task', row)) forbid();
  res.download(path.join(UPLOAD_DIR, a.stored_name), a.original_name);
});
attachments.delete('/:id', (req, res) => {
  const a = db.prepare('SELECT * FROM attachments WHERE id=?').get(req.params.id);
  if (!a) notFound();
  if (!req.isCoord && a.user_id !== req.user.id) forbid('Somente quem anexou ou o coordenador pode remover');
  db.prepare('DELETE FROM attachments WHERE id=?').run(a.id);
  fs.rm(path.join(UPLOAD_DIR, a.stored_name), () => {});
  audit(a.entity_type, a.entity_id, req.user.id, 'anexo_removido', 'Anexo', a.original_name, null);
  res.json({ ok: true });
});

// ---------- Compromissos / reuniões ----------
export const appointments = Router();
appointments.post('/', (req, res) => {
  const b = req.body || {};
  if (!b.title?.trim() || !b.start_at) bad('Informe título e data/hora');
  const userId = req.isCoord && b.user_id ? Number(b.user_id) : req.user.id;
  const info = db.prepare('INSERT INTO appointments(title,start_at,end_at,location,description,user_id,project_id,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(b.title.trim(), b.start_at, b.end_at || null, b.location || null, b.description || null, userId, b.project_id || null, req.user.id, nowStr());
  audit('appointment', info.lastInsertRowid, req.user.id, 'criacao', null, null, b.title.trim());
  res.status(201).json({ id: info.lastInsertRowid });
});
appointments.delete('/:id', (req, res) => {
  const a = db.prepare('SELECT * FROM appointments WHERE id=?').get(req.params.id);
  if (!a) notFound();
  if (!req.isCoord && a.created_by !== req.user.id && a.user_id !== req.user.id) forbid();
  db.prepare('DELETE FROM appointments WHERE id=?').run(a.id);
  audit('appointment', a.id, req.user.id, 'exclusao', null, a.title, null);
  res.json({ ok: true });
});

// ---------- Pesquisa global ----------
export const search = Router();
search.get('/', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  const like = `%${q}%`;
  const out = [];
  const taskScope = req.isCoord ? '' : 'AND (assignee_id=@uid OR creator_id=@uid)';
  for (const t of db.prepare(`SELECT id, code, title, status FROM tasks WHERE (title LIKE @like OR code LIKE @like OR purchase_order_ref LIKE @like OR description LIKE @like) ${taskScope} LIMIT 10`).all({ like, uid: req.user.id }))
    out.push({ type: 'Tarefa', title: `${t.code} — ${t.title}`, link: `/tarefas/${t.id}` });
  for (const mod of Object.values(MODULES)) {
    const cols = mod.fields.filter((f) => ['text', 'textarea'].includes(f.type)).map((f) => `${f.name} LIKE @like`);
    for (const r of db.prepare(`SELECT * FROM ${mod.table} WHERE ${cols.join(' OR ')} LIMIT 8`).all({ like }))
      out.push({ type: mod.singular, title: moduleTitle(mod, r), sub: r[mod.statusField], link: `/processos/${mod.key}/${r.id}` });
  }
  for (const p of db.prepare('SELECT id, name, client FROM projects WHERE name LIKE @like OR code LIKE @like OR client LIKE @like LIMIT 5').all({ like }))
    out.push({ type: 'Projeto', title: p.name, sub: p.client, link: `/projetos/${p.id}` });
  for (const s of db.prepare('SELECT id, name, kind, cnpj FROM suppliers WHERE name LIKE @like OR cnpj LIKE @like LIMIT 5').all({ like }))
    out.push({ type: s.kind, title: s.name, sub: s.cnpj, link: `/configuracoes?aba=fornecedores&q=${encodeURIComponent(s.name)}` });
  if (req.isCoord) for (const u of db.prepare('SELECT id, name, cargo FROM users WHERE name LIKE @like OR email LIKE @like LIMIT 5').all({ like }))
    out.push({ type: 'Usuário', title: u.name, sub: u.cargo, link: `/desempenho?user=${u.id}` });
  res.json(out);
});

// ---------- Auditoria ----------
export const auditRouter = Router();
auditRouter.get('/', requireCoord, (req, res) => {
  const { user_id, entity_type, from, to } = req.query;
  res.json(db.prepare(`SELECT a.*, u.name user_name FROM audit_log a LEFT JOIN users u ON u.id=a.user_id
    WHERE (@user_id IS NULL OR a.user_id=@user_id) AND (@entity_type IS NULL OR a.entity_type=@entity_type)
    AND (@from IS NULL OR date(a.created_at)>=@from) AND (@to IS NULL OR date(a.created_at)<=@to)
    ORDER BY a.id DESC LIMIT 1000`).all({ user_id: user_id || null, entity_type: entity_type || null, from: from || null, to: to || null }));
});

// ---------- Administração: backup, integrações, automações ----------
export const admin = Router();
admin.get('/backups', requireCoord, (req, res) => res.json(listBackups().map(({ path: _p, ...b }) => b)));
admin.post('/backups', requireCoord, async (req, res) => {
  const file = await createBackup();
  audit('system', null, req.user.id, 'backup', null, null, path.basename(file));
  res.json({ ok: true, file: path.basename(file) });
});
admin.get('/backups/:name', requireCoord, (req, res) => {
  const b = listBackups().find((x) => x.name === req.params.name);
  if (!b) notFound();
  res.download(b.path, b.name);
});
admin.get('/integrations', requireCoord, (req, res) => res.json({ sankhya: sankhyaStatus(), channels: channelStatus() }));
admin.post('/integrations/sankhya/test', requireCoord, async (req, res) => {
  const result = await sankhyaTestConnection();
  audit('system', null, req.user.id, 'teste_integracao', 'Sankhya', null, result.ok ? 'sucesso' : result.message);
  res.json(result);
});
admin.post('/automations/run', requireCoord, (req, res) => res.json(runAutomations()));
