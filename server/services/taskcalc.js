import { db, todayStr, daysBetween, getNumSetting } from '../db.js';
import { TASK_OPEN } from '../modules.js';

export const TASK_SELECT = `SELECT t.*, a.name assignee_name, a.avatar_color assignee_color, c.name creator_name,
  cat.name category_name, cat.color category_color, cat.complexity category_complexity,
  p.name project_name, s.name supplier_name,
  (SELECT COUNT(*) FROM tasks st WHERE st.parent_id=t.id) subtasks_total,
  (SELECT COUNT(*) FROM tasks st WHERE st.parent_id=t.id AND st.status='concluido') subtasks_done,
  (SELECT COUNT(*) FROM comments cm WHERE cm.entity_type='task' AND cm.entity_id=t.id) comments_count,
  (SELECT COUNT(*) FROM attachments at WHERE at.entity_type='task' AND at.entity_id=t.id) attachments_count
  FROM tasks t
  LEFT JOIN users a ON a.id=t.assignee_id
  LEFT JOIN users c ON c.id=t.creator_id
  LEFT JOIN categories cat ON cat.id=t.category_id
  LEFT JOIN projects p ON p.id=t.project_id
  LEFT JOIN suppliers s ON s.id=t.supplier_id`;

// Cálculos automáticos de prazo, atraso e acompanhamento
export function enrichTask(t, today = todayStr()) {
  if (!t) return t;
  const open = TASK_OPEN.includes(t.status);
  const dueSoonDays = getNumSetting('alert.task_due_days', 2);
  const staleDays = getNumSetting('alert.task_stale_days', 5);
  t.elapsed_days = daysBetween(t.opened_at, t.completed_at || today);
  t.days_remaining = t.due_date && open ? daysBetween(today, t.due_date) : null;
  t.days_late = 0;
  if (t.due_date) {
    if (open && t.due_date < today) t.days_late = daysBetween(t.due_date, today);
    if (t.status === 'concluido' && t.completed_at && t.completed_at.slice(0, 10) > t.due_date) t.days_late = daysBetween(t.due_date, t.completed_at);
  }
  t.execution_days = t.completed_at ? daysBetween(t.started_at || t.opened_at, t.completed_at) : null;
  if (t.status === 'concluido') t.percent = 100;
  else if (t.subtasks_total > 0) t.percent = Math.round((t.subtasks_done / t.subtasks_total) * 100);
  else t.percent = t.progress || 0;
  t.is_late = open && !!t.due_date && t.due_date < today;
  t.stale = open && daysBetween(t.updated_at, today) >= staleDays;
  let tracking = 'Sem prazo';
  if (t.status === 'cancelado') tracking = 'Cancelada';
  else if (t.status === 'concluido') tracking = t.days_late > 0 ? 'Concluída com atraso' : 'Concluída no prazo';
  else if (t.due_date) {
    if (t.due_date < today) tracking = 'Atrasada';
    else if (t.due_date === today) tracking = 'Vence hoje';
    else if (t.days_remaining <= dueSoonDays) tracking = 'Próxima do vencimento';
    else tracking = 'No prazo';
  }
  t.tracking_status = tracking;
  return t;
}

// Sugestão automática de prioridade com base no prazo e na criticidade da categoria
export function suggestPriority({ due_date, category_id }) {
  const today = todayStr();
  let score = 0;
  if (due_date) {
    const d = daysBetween(today, due_date);
    if (d < 0) score += 4; else if (d <= 1) score += 3; else if (d <= 3) score += 2; else if (d <= 7) score += 1;
  }
  if (category_id) {
    const c = db.prepare('SELECT complexity FROM categories WHERE id=?').get(category_id);
    if (c?.complexity >= 3) score += 1;
  }
  const key = score >= 4 ? 'urgente' : score >= 3 ? 'alta' : score >= 1 ? 'media' : 'baixa';
  const reasons = [];
  if (due_date) reasons.push(`prazo em ${daysBetween(today, due_date)} dia(s)`);
  if (score && category_id) reasons.push('criticidade da categoria');
  return { priority: key, reason: reasons.join(' e ') || 'sem prazo definido' };
}

export function nextTaskCode() {
  const r = db.prepare("SELECT MAX(id) m FROM tasks").get();
  const n = (r.m || 0) + 1;
  return `TAR-${String(n).padStart(5, '0')}`;
}
