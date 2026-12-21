import { db, todayStr, addDays, daysBetween } from '../db.js';
import { TASK_SELECT, enrichTask } from './taskcalc.js';
import { TASK_OPEN } from '../modules.js';

export function periodRange(period, ref = todayStr()) {
  const d = new Date(ref + 'T12:00:00');
  const iso = (x) => x.toISOString().slice(0, 10);
  if (period === 'dia') return { from: ref, to: ref };
  if (period === 'semana') { const day = (d.getDay() + 6) % 7; const s = new Date(d); s.setDate(d.getDate() - day); return { from: iso(s), to: addDays(iso(s), 6) }; }
  if (period === 'trimestre') { const q = Math.floor(d.getMonth() / 3) * 3; return { from: iso(new Date(d.getFullYear(), q, 1, 12)), to: iso(new Date(d.getFullYear(), q + 3, 0, 12)) }; }
  if (period === 'ano') return { from: `${d.getFullYear()}-01-01`, to: `${d.getFullYear()}-12-31` };
  return { from: iso(new Date(d.getFullYear(), d.getMonth(), 1, 12)), to: iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)) };
}

export function loadTasks(filters = {}) {
  const where = ['1=1']; const args = {};
  if (filters.user_id) { where.push('t.assignee_id=@user_id'); args.user_id = filters.user_id; }
  if (filters.project_id) { where.push('t.project_id=@project_id'); args.project_id = filters.project_id; }
  if (filters.category_id) { where.push('t.category_id=@category_id'); args.category_id = filters.category_id; }
  if (filters.priority) { where.push('t.priority=@priority'); args.priority = filters.priority; }
  if (filters.status) { where.push('t.status=@status'); args.status = filters.status; }
  if (filters.departamento) { where.push('a.departamento=@departamento'); args.departamento = filters.departamento; }
  const today = todayStr();
  return db.prepare(`${TASK_SELECT} WHERE ${where.join(' AND ')}`).all(args).map((t) => enrichTask(t, today));
}

const prioWeights = () => Object.fromEntries(db.prepare('SELECT key, weight FROM priorities').all().map((p) => [p.key, p.weight]));

// Indicadores por colaborador. Tarefas canceladas, duplicadas ou retiradas não penalizam.
export function userPerformance(users, from, to, extraFilters = {}) {
  const weights = prioWeights();
  const all = loadTasks(extraFilters).filter((t) => t.status !== 'cancelado' && !t.metrics_excluded);
  const inPeriod = (d) => d && d.slice(0, 10) >= from && d.slice(0, 10) <= to;
  const activityStmt = db.prepare(`SELECT
      (SELECT COUNT(*) FROM audit_log WHERE user_id=@u AND date(created_at) BETWEEN @from AND @to AND action NOT IN ('login')) +
      (SELECT COUNT(*) FROM process_events WHERE user_id=@u AND event_date BETWEEN @from AND @to) AS c`);
  const rows = users.map((u) => {
    const mine = all.filter((t) => t.assignee_id === u.id);
    const relevant = mine.filter((t) => t.opened_at.slice(0, 10) <= to && (!t.completed_at || t.completed_at.slice(0, 10) >= from));
    const completed = mine.filter((t) => t.status === 'concluido' && inPeriod(t.completed_at));
    const open = mine.filter((t) => TASK_OPEN.includes(t.status));
    const late = open.filter((t) => t.is_late);
    const onTime = completed.filter((t) => !t.due_date || t.days_late === 0);
    const lateDone = completed.filter((t) => t.days_late > 0);
    const exec = completed.map((t) => t.execution_days).filter((x) => x !== null);
    const complexityOf = (t) => t.complexity || t.category_complexity || 2;
    const points = completed.reduce((a, t) => a + (weights[t.priority] || 1) * complexityOf(t) * (t.days_late > 0 ? 0.6 : 1), 0);
    const workload = open.reduce((a, t) => a + (weights[t.priority] || 1) * complexityOf(t), 0);
    const assigned = relevant.length;
    return {
      user_id: u.id, name: u.name, avatar_color: u.avatar_color, cargo: u.cargo,
      atribuidas: assigned,
      concluidas: completed.length,
      em_andamento: open.filter((t) => t.status === 'em_andamento').length,
      pendentes: open.length,
      atrasadas: late.length,
      no_prazo: onTime.length,
      fora_prazo: lateDone.length,
      taxa_conclusao: assigned ? +(completed.length / assigned * 100).toFixed(1) : null,
      cumprimento_prazo: completed.length ? +(onTime.length / completed.length * 100).toFixed(1) : null,
      taxa_atraso: assigned ? +((late.length + lateDone.length) / assigned * 100).toFixed(1) : null,
      tempo_medio: exec.length ? +(exec.reduce((a, b) => a + b, 0) / exec.length).toFixed(1) : null,
      atividades: activityStmt.get({ u: u.id, from, to }).c,
      sem_atualizacao: open.filter((t) => t.stale).length,
      pontos: +points.toFixed(1),
      carga_atual: +workload.toFixed(1),
    };
  });
  // Índice composto (0–100): não depende só da quantidade concluída
  const maxPoints = Math.max(1, ...rows.map((r) => r.pontos));
  const maxLoad = Math.max(1, ...rows.map((r) => r.carga_atual));
  for (const r of rows) {
    const prazo = r.cumprimento_prazo ?? 100;
    const conclusao = r.taxa_conclusao ?? 0;
    const volume = (r.pontos / maxPoints) * 100;
    const atraso = 100 - (r.taxa_atraso ?? 0);
    const carga = (r.carga_atual / maxLoad) * 100;
    r.indice = r.atribuidas ? Math.round(prazo * 0.3 + conclusao * 0.2 + volume * 0.25 + atraso * 0.15 + carga * 0.1) : null;
  }
  return rows;
}

export function groupByMonth(dates, months = 6, ref = todayStr()) {
  const out = [];
  const d = new Date(ref + 'T12:00:00');
  for (let i = months - 1; i >= 0; i--) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1, 12);
    out.push({ key: m.toISOString().slice(0, 7), label: m.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }) });
  }
  return out.map((m) => ({ ...m, count: dates.filter((x) => x && x.slice(0, 7) === m.key).length }));
}

export { daysBetween };
