import { Router } from 'express';
import { db, nowStr, todayStr, addDays } from '../db.js';
import { requireCoord, forbid, notFound, bad } from '../auth.js';
import { audit, auditDiff, recordDateChange, auditTrail, dateChanges } from '../services/audit.js';
import { notify, notifyCoordinators } from '../services/notify.js';
import { TASK_SELECT, enrichTask, suggestPriority } from '../services/taskcalc.js';
import { TASK_STATUSES, TASK_OPEN } from '../modules.js';

const r = Router();
const STATUS_KEYS = TASK_STATUSES.map((s) => s.key);
const PRIORITIES = ['baixa', 'media', 'alta', 'urgente'];
const LABELS = {
  title: 'Título', description: 'Descrição', assignee_id: 'Responsável', due_date: 'Prazo', status: 'Status',
  priority: 'Prioridade', category_id: 'Categoria', project_id: 'Projeto', supplier_id: 'Fornecedor',
  purchase_order_ref: 'Nº pedido', notes: 'Observações', progress: 'Percentual', completed_at: 'Conclusão',
  recurrence: 'Recorrência', complexity: 'Complexidade', parent_id: 'Tarefa pai', metrics_excluded: 'Exclusão de indicadores',
};
const statusLabel = (k) => TASK_STATUSES.find((s) => s.key === k)?.label || k;

function loadTask(id) {
  const t = db.prepare(`${TASK_SELECT} WHERE t.id=?`).get(id);
  if (!t) notFound('Tarefa não encontrada');
  return enrichTask(t);
}
function canSee(req, t) {
  return req.isCoord || t.assignee_id === req.user.id || t.creator_id === req.user.id;
}
function canEdit(req, t) {
  return req.isCoord || t.assignee_id === req.user.id || t.creator_id === req.user.id;
}

// Aplica regras ao mudar status (conclusão exige data efetiva, início registra data)
function statusSideEffects(before, patch) {
  if (!patch.status || patch.status === before.status) return;
  if (!STATUS_KEYS.includes(patch.status)) bad('Status inválido');
  if (patch.status === 'concluido') {
    patch.completed_at = patch.completed_at || nowStr();
    patch.progress = 100;
  } else if (before.status === 'concluido') {
    patch.completed_at = null; // reabertura: a data anterior permanece no histórico de auditoria
  }
  if (patch.status === 'em_andamento' && !before.started_at) patch.started_at = nowStr();
}

function createRecurrence(t, userId) {
  if (!t.recurrence || t.recurrence === 'nenhuma' || !t.due_date) return null;
  const step = { diaria: 1, semanal: 7, quinzenal: 14, mensal: 30 }[t.recurrence];
  if (!step) return null;
  let nextDue = addDays(t.due_date, step);
  if (t.recurrence === 'mensal') {
    const d = new Date(t.due_date + 'T12:00:00'); d.setMonth(d.getMonth() + 1);
    nextDue = d.toISOString().slice(0, 10);
  }
  const info = db.prepare(`INSERT INTO tasks(title,description,assignee_id,creator_id,opened_at,due_date,original_due_date,status,priority,
    category_id,project_id,supplier_id,purchase_order_ref,notes,recurrence,recurrence_source_id,complexity,updated_at)
    VALUES (?,?,?,?,?,?,?,'a_fazer',?,?,?,?,?,?,?,?,?,?)`).run(
    t.title, t.description, t.assignee_id, userId, nowStr(), nextDue, nextDue, t.priority, t.category_id, t.project_id,
    t.supplier_id, t.purchase_order_ref, t.notes, t.recurrence, t.recurrence_source_id || t.id, t.complexity, nowStr());
  const id = info.lastInsertRowid;
  db.prepare("UPDATE tasks SET code=? WHERE id=?").run(`TAR-${String(id).padStart(5, '0')}`, id);
  audit('task', id, userId, 'criacao', null, null, `Recorrência gerada a partir de ${t.code}`);
  return id;
}

r.get('/', (req, res) => {
  const q = req.query;
  const where = ['1=1'];
  const args = [];
  if (!req.isCoord) { where.push('(t.assignee_id=? OR t.creator_id=?)'); args.push(req.user.id, req.user.id); }
  if (q.mine === '1') { where.push('t.assignee_id=?'); args.push(req.user.id); }
  if (q.assignee_id) { where.push('t.assignee_id=?'); args.push(q.assignee_id); }
  if (q.status) { const list = String(q.status).split(','); where.push(`t.status IN (${list.map(() => '?').join(',')})`); args.push(...list); }
  if (q.open === '1') where.push(`t.status IN (${TASK_OPEN.map((s) => `'${s}'`).join(',')})`);
  if (q.priority) { where.push('t.priority=?'); args.push(q.priority); }
  if (q.category_id) { where.push('t.category_id=?'); args.push(q.category_id); }
  if (q.project_id) { where.push('t.project_id=?'); args.push(q.project_id); }
  if (q.supplier_id) { where.push('t.supplier_id=?'); args.push(q.supplier_id); }
  if (q.departamento) { where.push('a.departamento=?'); args.push(q.departamento); }
  if (q.parent_id) { where.push('t.parent_id=?'); args.push(q.parent_id); }
  else if (q.include_subtasks !== '1') where.push('t.parent_id IS NULL');
  if (q.from) { where.push('date(t.opened_at)>=?'); args.push(q.from); }
  if (q.to) { where.push('date(t.opened_at)<=?'); args.push(q.to); }
  if (q.q) {
    where.push('(t.title LIKE ? OR t.code LIKE ? OR t.description LIKE ? OR t.purchase_order_ref LIKE ?)');
    const like = `%${q.q}%`; args.push(like, like, like, like);
  }
  let rows = db.prepare(`${TASK_SELECT} WHERE ${where.join(' AND ')} ORDER BY t.sort_order, t.id DESC LIMIT 2000`).all(...args).map((t) => enrichTask(t));
  if (q.flag === 'atrasadas') rows = rows.filter((t) => t.is_late);
  if (q.flag === 'hoje') rows = rows.filter((t) => t.tracking_status === 'Vence hoje');
  if (q.flag === 'proximas') rows = rows.filter((t) => t.tracking_status === 'Próxima do vencimento');
  if (q.flag === 'sem_atualizacao') rows = rows.filter((t) => t.stale);
  res.json(rows);
});

r.get('/suggest-priority', (req, res) => res.json(suggestPriority(req.query)));

r.get('/:id', (req, res) => {
  const t = loadTask(req.params.id);
  if (!canSee(req, t)) forbid();
  const subtasks = db.prepare(`${TASK_SELECT} WHERE t.parent_id=? ORDER BY t.id`).all(t.id).map((x) => enrichTask(x));
  const links = db.prepare(`SELECT l.kind, t.id, t.code, t.title, t.status FROM task_links l JOIN tasks t ON t.id=l.related_id WHERE l.task_id=?
    UNION SELECT l.kind, t.id, t.code, t.title, t.status FROM task_links l JOIN tasks t ON t.id=l.task_id WHERE l.related_id=?`).all(t.id, t.id);
  const comments = db.prepare(`SELECT c.*, u.name user_name, u.avatar_color FROM comments c LEFT JOIN users u ON u.id=c.user_id
    WHERE entity_type='task' AND entity_id=? ORDER BY c.id`).all(t.id);
  const attachments = db.prepare(`SELECT a.*, u.name user_name FROM attachments a LEFT JOIN users u ON u.id=a.user_id
    WHERE entity_type='task' AND entity_id=? ORDER BY a.id DESC`).all(t.id);
  const deadlineRequests = db.prepare(`SELECT d.*, u.name requested_by_name, v.name decided_by_name FROM deadline_requests d
    LEFT JOIN users u ON u.id=d.requested_by LEFT JOIN users v ON v.id=d.decided_by WHERE task_id=? ORDER BY d.id DESC`).all(t.id);
  const parent = t.parent_id ? db.prepare('SELECT id, code, title FROM tasks WHERE id=?').get(t.parent_id) : null;
  res.json({ ...t, parent, subtasks, links, comments, attachments, deadline_requests: deadlineRequests,
    history: auditTrail('task', t.id), date_changes: dateChanges('task', t.id) });
});

r.post('/', (req, res) => {
  const b = req.body || {};
  if (!b.title?.trim()) bad('Informe o título da tarefa');
  let assignee = b.assignee_id ? Number(b.assignee_id) : req.user.id;
  if (!req.isCoord && assignee !== req.user.id) {
    // Colaborador pode criar tarefa para si; para outro usuário, apenas coordenador
    forbid('Colaboradores só podem criar tarefas para si mesmos. Peça ao coordenador para atribuir a outra pessoa.');
  }
  if (b.priority && !PRIORITIES.includes(b.priority)) bad('Prioridade inválida');
  const status = STATUS_KEYS.includes(b.status) ? b.status : 'a_fazer';
  if (b.parent_id) {
    const p = db.prepare('SELECT * FROM tasks WHERE id=?').get(b.parent_id);
    if (!p) bad('Tarefa pai não encontrada');
    if (!canEdit(req, p)) forbid();
  }
  const now = nowStr();
  const info = db.prepare(`INSERT INTO tasks(title,description,assignee_id,creator_id,opened_at,due_date,original_due_date,status,priority,
    category_id,project_id,supplier_id,purchase_order_ref,notes,parent_id,recurrence,complexity,started_at,completed_at,progress,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    b.title.trim(), b.description || null, assignee, req.user.id, now, b.due_date || null, b.due_date || null, status,
    b.priority || suggestPriority(b).priority, b.category_id || null, b.project_id || null, b.supplier_id || null,
    b.purchase_order_ref || null, b.notes || null, b.parent_id || null, b.recurrence || 'nenhuma', b.complexity || null,
    status === 'em_andamento' ? now : null, status === 'concluido' ? now : null, status === 'concluido' ? 100 : 0, now);
  const id = Number(info.lastInsertRowid);
  db.prepare('UPDATE tasks SET code=? WHERE id=?').run(`TAR-${String(id).padStart(5, '0')}`, id);
  audit('task', id, req.user.id, 'criacao', null, null, b.title.trim());
  if (assignee !== req.user.id) {
    notify(assignee, 'tarefa_atribuida', 'Nova tarefa atribuída a você', `${b.title.trim()} — por ${req.user.name}`, `/tarefas/${id}`);
  }
  res.status(201).json(loadTask(id));
});

r.put('/:id', (req, res) => {
  const before = loadTask(req.params.id);
  if (!canEdit(req, before)) forbid('Você só pode atualizar tarefas sob sua responsabilidade');
  const b = req.body || {};
  const allowed = ['title', 'description', 'status', 'priority', 'category_id', 'project_id', 'supplier_id', 'purchase_order_ref',
    'notes', 'progress', 'recurrence', 'complexity', 'due_date', 'assignee_id', 'completed_at', 'metrics_excluded', 'cancel_reason'];
  const patch = {};
  for (const k of allowed) if (k in b) patch[k] = b[k] === '' ? null : b[k];
  if (patch.priority && !PRIORITIES.includes(patch.priority)) bad('Prioridade inválida');
  if ('metrics_excluded' in patch && !req.isCoord) delete patch.metrics_excluded;

  // Prazo: alteração só mediante registro de motivo; o prazo original nunca é apagado
  if ('due_date' in patch && (patch.due_date || null) !== (before.due_date || null)) {
    const selfOwned = before.creator_id === req.user.id && before.assignee_id === req.user.id;
    if (!req.isCoord && !selfOwned) forbid('Para alterar o prazo, utilize "Solicitar alteração de prazo"');
    if (!b.due_reason?.trim() && before.due_date) bad('Informe o motivo da alteração de prazo');
  } else delete patch.due_date;

  // Transferência de responsável
  if ('assignee_id' in patch && Number(patch.assignee_id) !== before.assignee_id) {
    if (!req.isCoord && before.creator_id !== req.user.id) forbid('Apenas o coordenador ou quem criou a tarefa pode transferi-la');
    patch.assignee_id = Number(patch.assignee_id);
  } else delete patch.assignee_id;

  if ('completed_at' in patch && !req.isCoord && patch.completed_at !== before.completed_at && before.status === 'concluido' && !patch.status) {
    // permitido ajustar a data efetiva pelo responsável, fica auditado
  }
  statusSideEffects(before, patch);
  if ((patch.status || before.status) === 'concluido' && !('completed_at' in patch ? patch.completed_at : before.completed_at)) {
    bad('Não é possível concluir a tarefa sem registrar a data efetiva de conclusão');
  }
  if (patch.status === 'cancelado' && !patch.cancel_reason && !before.cancel_reason) patch.cancel_reason = b.reason || null;
  if (!Object.keys(patch).length) return res.json(before);
  patch.updated_at = nowStr();
  const sets = Object.keys(patch).map((k) => `${k}=@${k}`).join(',');
  db.prepare(`UPDATE tasks SET ${sets} WHERE id=@id`).run({ ...patch, id: before.id });
  auditDiff('task', before.id, req.user.id, before, patch, LABELS);

  if ('due_date' in patch) {
    recordDateChange('task', before.id, 'due_date', before.due_date, patch.due_date, b.due_reason, req.user.id);
    if (!before.original_due_date) db.prepare('UPDATE tasks SET original_due_date=? WHERE id=?').run(patch.due_date, before.id);
    if (before.assignee_id !== req.user.id) notify(before.assignee_id, 'prazo_alterado', `Prazo alterado: ${before.code}`,
      `${before.due_date || '—'} → ${patch.due_date || '—'}. Motivo: ${b.due_reason || '—'}`, `/tarefas/${before.id}`);
  }
  if ('assignee_id' in patch) {
    const reason = b.transfer_reason || null;
    audit('task', before.id, req.user.id, 'transferencia', 'Responsável', before.assignee_name, `${patch.assignee_id}${reason ? ' — ' + reason : ''}`);
    notify(patch.assignee_id, 'tarefa_atribuida', `Tarefa transferida para você: ${before.code}`, `${before.title} — por ${req.user.name}`, `/tarefas/${before.id}`);
    if (before.assignee_id && before.assignee_id !== req.user.id) notify(before.assignee_id, 'responsavel_alterado',
      `Tarefa ${before.code} foi transferida`, `${before.title} agora está com outro responsável`, `/tarefas/${before.id}`);
  }
  if (patch.status === 'concluido') createRecurrence({ ...before, ...patch }, req.user.id);
  if (patch.status && before.creator_id !== req.user.id && before.creator_id !== before.assignee_id && ['concluido', 'em_validacao'].includes(patch.status)) {
    notify(before.creator_id, 'status_tarefa', `${before.code} — ${statusLabel(patch.status)}`, before.title, `/tarefas/${before.id}`);
  }
  res.json(loadTask(before.id));
});

// Movimentação no Kanban
r.patch('/:id/move', (req, res) => {
  const before = loadTask(req.params.id);
  if (!canEdit(req, before)) forbid('Você só pode mover tarefas sob sua responsabilidade');
  const patch = {};
  if (req.body.status && req.body.status !== before.status) patch.status = req.body.status;
  if (req.body.sort_order !== undefined) patch.sort_order = Number(req.body.sort_order);
  statusSideEffects(before, patch);
  if (!Object.keys(patch).length) return res.json(before);
  patch.updated_at = nowStr();
  db.prepare(`UPDATE tasks SET ${Object.keys(patch).map((k) => `${k}=@${k}`).join(',')} WHERE id=@id`).run({ ...patch, id: before.id });
  const { sort_order, ...auditable } = patch;
  auditDiff('task', before.id, req.user.id, before, auditable, LABELS);
  if (patch.status === 'concluido') createRecurrence({ ...before, ...patch }, req.user.id);
  res.json(loadTask(before.id));
});

r.delete('/:id', requireCoord, (req, res) => {
  const t = loadTask(req.params.id);
  db.prepare('DELETE FROM tasks WHERE id=?').run(t.id);
  audit('task', t.id, req.user.id, 'exclusao', null, t.code, null);
  res.json({ ok: true });
});

r.post('/:id/comments', (req, res) => {
  const t = loadTask(req.params.id);
  if (!canSee(req, t)) forbid();
  const body = (req.body.body || '').trim();
  if (!body) bad('Comentário vazio');
  db.prepare('INSERT INTO comments(entity_type,entity_id,user_id,body,created_at) VALUES (?,?,?,?,?)').run('task', t.id, req.user.id, body, nowStr());
  db.prepare('UPDATE tasks SET updated_at=? WHERE id=?').run(nowStr(), t.id);
  audit('task', t.id, req.user.id, 'comentario', null, null, body.slice(0, 200));
  const targets = new Set([t.assignee_id, t.creator_id]);
  targets.delete(req.user.id);
  for (const u of targets) notify(u, 'novo_comentario', `Novo comentário em ${t.code}`, `${req.user.name}: ${body.slice(0, 120)}`, `/tarefas/${t.id}`);
  res.status(201).json({ ok: true });
});

r.post('/:id/links', (req, res) => {
  const t = loadTask(req.params.id);
  if (!canEdit(req, t)) forbid();
  const other = db.prepare('SELECT id, code FROM tasks WHERE id=? OR code=?').get(req.body.related_id, req.body.related_id);
  if (!other || other.id === t.id) bad('Tarefa relacionada inválida');
  db.prepare('INSERT OR IGNORE INTO task_links(task_id,related_id,kind) VALUES (?,?,?)').run(t.id, other.id, req.body.kind || 'relacionada');
  audit('task', t.id, req.user.id, 'vinculo', 'Tarefa relacionada', null, other.code);
  res.status(201).json({ ok: true });
});
r.delete('/:id/links/:rid', (req, res) => {
  const t = loadTask(req.params.id);
  if (!canEdit(req, t)) forbid();
  db.prepare('DELETE FROM task_links WHERE (task_id=? AND related_id=?) OR (task_id=? AND related_id=?)').run(t.id, req.params.rid, req.params.rid, t.id);
  audit('task', t.id, req.user.id, 'vinculo_removido', 'Tarefa relacionada', req.params.rid, null);
  res.json({ ok: true });
});

// Solicitação de alteração de prazo (colaborador) e decisão (coordenador)
r.post('/:id/deadline-request', (req, res) => {
  const t = loadTask(req.params.id);
  if (!canEdit(req, t)) forbid();
  const { requested_due, reason } = req.body;
  if (!requested_due) bad('Informe o novo prazo');
  if (!reason?.trim()) bad('Informe o motivo');
  db.prepare(`INSERT INTO deadline_requests(task_id,requested_by,current_due,requested_due,reason,created_at) VALUES (?,?,?,?,?,?)`)
    .run(t.id, req.user.id, t.due_date, requested_due, reason.trim(), nowStr());
  audit('task', t.id, req.user.id, 'solicitacao_prazo', 'Prazo', t.due_date, requested_due);
  notifyCoordinators('solicitacao_prazo', `Solicitação de prazo: ${t.code}`, `${req.user.name} pediu ${requested_due}. Motivo: ${reason}`, `/tarefas/${t.id}`, null, req.user.id);
  res.status(201).json({ ok: true });
});

export const deadlineRouter = Router();
deadlineRouter.get('/', (req, res) => {
  const where = req.isCoord ? '1=1' : 'd.requested_by=?';
  const args = req.isCoord ? [] : [req.user.id];
  const status = req.query.status || 'pendente';
  res.json(db.prepare(`SELECT d.*, t.code, t.title, u.name requested_by_name FROM deadline_requests d JOIN tasks t ON t.id=d.task_id
    LEFT JOIN users u ON u.id=d.requested_by WHERE ${where} AND d.status=? ORDER BY d.id DESC`).all(...args, status));
});
deadlineRouter.post('/:id/decide', requireCoord, (req, res) => {
  const d = db.prepare('SELECT * FROM deadline_requests WHERE id=?').get(req.params.id);
  if (!d) notFound();
  if (d.status !== 'pendente') bad('Solicitação já decidida');
  const approve = !!req.body.approve;
  db.prepare('UPDATE deadline_requests SET status=?, decided_by=?, decided_at=?, decision_note=? WHERE id=?')
    .run(approve ? 'aprovada' : 'recusada', req.user.id, nowStr(), req.body.note || null, d.id);
  const t = db.prepare('SELECT * FROM tasks WHERE id=?').get(d.task_id);
  if (approve) {
    db.prepare('UPDATE tasks SET due_date=?, updated_at=?, original_due_date=COALESCE(original_due_date, ?) WHERE id=?').run(d.requested_due, nowStr(), t.due_date, t.id);
    recordDateChange('task', t.id, 'due_date', t.due_date, d.requested_due, `Solicitação aprovada: ${d.reason}`, req.user.id);
    audit('task', t.id, req.user.id, 'alteracao', 'Prazo', t.due_date, d.requested_due);
  }
  audit('task', t.id, req.user.id, approve ? 'prazo_aprovado' : 'prazo_recusado', 'Solicitação de prazo', d.requested_due, req.body.note || null);
  notify(d.requested_by, 'prazo_alterado', `Solicitação de prazo ${approve ? 'aprovada' : 'recusada'}: ${t.code}`, req.body.note || null, `/tarefas/${t.id}`);
  res.json({ ok: true });
});

export default r;
