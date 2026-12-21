import { Router } from 'express';
import { db, nowStr, todayStr, addDays } from '../db.js';
import { forbid, bad, notFound } from '../auth.js';
import { audit } from '../services/audit.js';
import { TASK_SELECT, enrichTask } from '../services/taskcalc.js';
import { TASK_OPEN, PLANNED_KINDS, MODULES, ENTITY_TO_MODULE, moduleTitle } from '../modules.js';

export const diary = Router();
const OPEN = TASK_OPEN.map((s) => `'${s}'`).join(',');
const FIELDS = ['realizado', 'concluidas', 'pendentes', 'motivo_nao_conclusao', 'problemas', 'proximas_providencias', 'observacoes'];

function targetUser(req) {
  const uid = req.query.user_id || req.body?.user_id;
  if (uid && Number(uid) !== req.user.id) {
    if (!req.isCoord) forbid('Somente o coordenador pode consultar diários de outros colaboradores');
    return Number(uid);
  }
  return req.user.id;
}

function nextWorkday(date) {
  let d = addDays(date, 1);
  while ([0, 6].includes(new Date(d + 'T12:00:00').getDay())) d = addDays(d, 1);
  return d;
}

// Atividades efetivamente registradas no dia (consolidadas do sistema)
function dayActivity(userId, date) {
  const completed = db.prepare(`SELECT id, code, title FROM tasks WHERE assignee_id=? AND status='concluido' AND date(completed_at)=?`).all(userId, date);
  const events = db.prepare(`SELECT entity_type, entity_id, kind, info FROM process_events WHERE user_id=? AND event_date=?`).all(userId, date).map((e) => {
    const mod = ENTITY_TO_MODULE[e.entity_type];
    const row = mod ? db.prepare(`SELECT * FROM ${mod.table} WHERE id=?`).get(e.entity_id) : null;
    return { ...e, module: mod?.key, title: mod && row ? moduleTitle(mod, row) : '', module_label: mod?.singular };
  });
  const changes = db.prepare(`SELECT COUNT(*) c FROM audit_log WHERE user_id=? AND date(created_at)=? AND action NOT IN ('login')`).get(userId, date).c;
  const plannedDone = db.prepare('SELECT * FROM planned_activities WHERE user_id=? AND date=? AND done=1').all(userId, date);
  const plannedOpen = db.prepare('SELECT * FROM planned_activities WHERE user_id=? AND date=? AND done=0').all(userId, date);
  return { completed, events, changes, plannedDone, plannedOpen };
}

diary.get('/', (req, res) => {
  const userId = targetUser(req);
  const date = req.query.date || todayStr();
  const entry = db.prepare('SELECT * FROM diary_entries WHERE user_id=? AND date=?').get(userId, date) || null;
  const pending = db.prepare(`${TASK_SELECT} WHERE t.assignee_id=? AND t.status IN (${OPEN}) ORDER BY t.due_date IS NULL, t.due_date`).all(userId).map((t) => enrichTask(t));
  const planned = db.prepare(`SELECT pa.*, s.name supplier_name, p.name project_name FROM planned_activities pa
    LEFT JOIN suppliers s ON s.id=pa.supplier_id LEFT JOIN projects p ON p.id=pa.project_id
    WHERE pa.user_id=? AND pa.date>=? ORDER BY pa.date, pa.time IS NULL, pa.time LIMIT 200`).all(userId, date);
  const user = db.prepare('SELECT id, name, avatar_color FROM users WHERE id=?').get(userId);
  res.json({ user, date, entry, summary: entry?.summary_json ? JSON.parse(entry.summary_json) : null, pending, planned, activity: dayActivity(userId, date), kinds: PLANNED_KINDS });
});

diary.put('/', (req, res) => {
  const userId = req.user.id; // cada colaborador escreve somente o próprio diário
  const date = req.body.date || todayStr();
  if (date > todayStr()) bad('Não é possível registrar diário em data futura');
  const existing = db.prepare('SELECT * FROM diary_entries WHERE user_id=? AND date=?').get(userId, date);
  const data = {};
  for (const f of FIELDS) if (f in req.body) data[f] = req.body[f] || null;
  if (existing) {
    if (Object.keys(data).length) db.prepare(`UPDATE diary_entries SET ${Object.keys(data).map((k) => `${k}=@${k}`).join(',')}, updated_at=@u WHERE id=@id`).run({ ...data, u: nowStr(), id: existing.id });
    audit('diary', existing.id, userId, 'alteracao', 'Diário de bordo', null, date);
  } else {
    const cols = ['user_id', 'date', ...Object.keys(data), 'updated_at'];
    const info = db.prepare(`INSERT INTO diary_entries(${cols.join(',')}) VALUES (${cols.map((c) => '@' + c).join(',')})`).run({ user_id: userId, date, ...data, updated_at: nowStr() });
    audit('diary', info.lastInsertRowid, userId, 'criacao', 'Diário de bordo', null, date);
  }
  res.json(db.prepare('SELECT * FROM diary_entries WHERE user_id=? AND date=?').get(userId, date));
});

// "Encerrar meu dia": consolida o dia e programa o próximo
diary.post('/close', (req, res) => {
  const userId = req.user.id;
  const date = req.body.date || todayStr();
  const act = dayActivity(userId, date);
  const pending = db.prepare(`${TASK_SELECT} WHERE t.assignee_id=? AND t.status IN (${OPEN}) ORDER BY t.due_date IS NULL, t.due_date`).all(userId).map((t) => enrichTask(t));
  const next = nextWorkday(date);
  // atividades programadas não concluídas passam para o próximo dia útil, se o usuário pedir
  if (req.body.carry_over) {
    const moved = db.prepare('UPDATE planned_activities SET date=? WHERE user_id=? AND date<=? AND done=0').run(next, userId, date);
    if (moved.changes) audit('planned', null, userId, 'reprogramacao', 'Atividades programadas', date, `${moved.changes} para ${next}`);
  }
  const nextPlanned = db.prepare('SELECT kind, description, time FROM planned_activities WHERE user_id=? AND date=? AND done=0 ORDER BY time').all(userId, next);
  const followups = db.prepare(`SELECT id, number FROM purchase_orders WHERE buyer_id=? AND next_followup=? AND status NOT IN ('Entregue','Cancelado')`).all(userId, next);
  const dueNext = pending.filter((t) => t.due_date === next);
  const summary = {
    date, next_day: next, closed_at: nowStr(),
    concluidas: act.completed, registros: act.events, alteracoes: act.changes,
    programadas_realizadas: act.plannedDone.map((p) => ({ kind: p.kind, description: p.description })),
    programadas_nao_realizadas: act.plannedOpen.map((p) => ({ kind: p.kind, description: p.description })),
    pendencias: pending.map((t) => ({ id: t.id, code: t.code, title: t.title, tracking: t.tracking_status, due_date: t.due_date })),
    atrasadas: pending.filter((t) => t.is_late).length,
    proximo_dia: { programadas: nextPlanned, followups, vencimentos: dueNext.map((t) => ({ id: t.id, code: t.code, title: t.title })) },
  };
  const autoConcluidas = act.completed.map((t) => `${t.code} — ${t.title}`).join('\n');
  const autoPendentes = pending.slice(0, 30).map((t) => `${t.code} — ${t.title} (${t.tracking_status})`).join('\n');
  const existing = db.prepare('SELECT * FROM diary_entries WHERE user_id=? AND date=?').get(userId, date);
  if (existing) {
    db.prepare(`UPDATE diary_entries SET closed_at=?, summary_json=?, concluidas=COALESCE(concluidas, ?), pendentes=COALESCE(pendentes, ?), updated_at=? WHERE id=?`)
      .run(nowStr(), JSON.stringify(summary), autoConcluidas || null, autoPendentes || null, nowStr(), existing.id);
  } else {
    db.prepare(`INSERT INTO diary_entries(user_id,date,concluidas,pendentes,closed_at,summary_json,updated_at) VALUES (?,?,?,?,?,?,?)`)
      .run(userId, date, autoConcluidas || null, autoPendentes || null, nowStr(), JSON.stringify(summary), nowStr());
  }
  audit('diary', null, userId, 'encerramento_dia', 'Diário de bordo', null, date);
  res.json(summary);
});

diary.get('/timeline', (req, res) => {
  const userId = req.query.all === '1' && req.isCoord ? null : targetUser(req);
  const from = req.query.from || addDays(todayStr(), -60);
  const to = req.query.to || todayStr();
  const rows = db.prepare(`SELECT d.*, u.name user_name, u.avatar_color FROM diary_entries d JOIN users u ON u.id=d.user_id
    WHERE (? IS NULL OR d.user_id=?) AND d.date BETWEEN ? AND ? ORDER BY d.date DESC, u.name`).all(userId, userId, from, to);
  res.json(rows.map((r) => ({ ...r, summary: r.summary_json ? JSON.parse(r.summary_json) : null, summary_json: undefined })));
});

// Atividades programadas (agenda do comprador)
export const planned = Router();
planned.get('/', (req, res) => {
  const userId = targetUser(req);
  const { from = todayStr(), to = addDays(todayStr(), 30) } = req.query;
  res.json(db.prepare(`SELECT pa.*, s.name supplier_name FROM planned_activities pa LEFT JOIN suppliers s ON s.id=pa.supplier_id
    WHERE user_id=? AND date BETWEEN ? AND ? ORDER BY date, time`).all(userId, from, to));
});
planned.post('/', (req, res) => {
  const b = req.body || {};
  if (!b.description?.trim()) bad('Descreva a atividade');
  if (!b.date) bad('Informe a data');
  const kind = PLANNED_KINDS.includes(b.kind) ? b.kind : 'Outro';
  const info = db.prepare(`INSERT INTO planned_activities(user_id,date,time,kind,description,supplier_id,project_id,related_type,related_id,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?)`).run(req.user.id, b.date, b.time || null, kind, b.description.trim(), b.supplier_id || null, b.project_id || null,
    b.related_type || null, b.related_id || null, nowStr());
  audit('planned', info.lastInsertRowid, req.user.id, 'criacao', kind, null, b.description.trim());
  res.status(201).json(db.prepare('SELECT * FROM planned_activities WHERE id=?').get(info.lastInsertRowid));
});
planned.put('/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM planned_activities WHERE id=?').get(req.params.id);
  if (!p) notFound();
  if (p.user_id !== req.user.id) forbid();
  const patch = {};
  for (const k of ['date', 'time', 'kind', 'description', 'supplier_id', 'project_id']) if (k in req.body) patch[k] = req.body[k] || null;
  if ('done' in req.body) { patch.done = req.body.done ? 1 : 0; patch.done_at = req.body.done ? nowStr() : null; }
  if (Object.keys(patch).length) db.prepare(`UPDATE planned_activities SET ${Object.keys(patch).map((k) => `${k}=@${k}`).join(',')} WHERE id=@id`).run({ ...patch, id: p.id });
  audit('planned', p.id, req.user.id, 'done' in patch ? (patch.done ? 'realizada' : 'reaberta') : 'alteracao', p.kind, null, p.description);
  res.json(db.prepare('SELECT * FROM planned_activities WHERE id=?').get(p.id));
});
planned.delete('/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM planned_activities WHERE id=?').get(req.params.id);
  if (!p) notFound();
  if (p.user_id !== req.user.id) forbid();
  db.prepare('DELETE FROM planned_activities WHERE id=?').run(p.id);
  audit('planned', p.id, req.user.id, 'exclusao', p.kind, p.description, null);
  res.json({ ok: true });
});
