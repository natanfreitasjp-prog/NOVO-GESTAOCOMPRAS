import { Router } from 'express';
import { db, todayStr, addDays, daysBetween } from '../db.js';
import { forbid, notFound } from '../auth.js';
import { TASK_SELECT, enrichTask } from '../services/taskcalc.js';
import { MODULES, TASK_OPEN, TASK_STATUSES, TASK_WAITING, moduleTitle } from '../modules.js';
import { listModule, moduleSummary, enrichProcess, moduleSelect } from '../services/processes.js';
import { loadTasks, userPerformance, periodRange, groupByMonth } from '../services/metrics.js';

const r = Router();
const OPEN = TASK_OPEN.map((s) => `'${s}'`).join(',');

// ---------- Dashboard geral ----------
r.get('/dashboard', (req, res) => {
  const q = { ...req.query };
  if (!req.isCoord) q.user_id = req.user.id;
  const today = todayStr();
  let tasks = loadTasks(q);
  if (q.from) tasks = tasks.filter((t) => t.opened_at.slice(0, 10) >= q.from || (t.completed_at && t.completed_at.slice(0, 10) >= q.from) || TASK_OPEN.includes(t.status));
  if (q.to) tasks = tasks.filter((t) => t.opened_at.slice(0, 10) <= q.to);
  const open = tasks.filter((t) => TASK_OPEN.includes(t.status));
  const processFilter = { project_id: q.project_id, owner_id: q.user_id };
  const summaries = Object.fromEntries(Object.values(MODULES).map((m) => [m.key, moduleSummary(m, listModule(m, processFilter))]));
  const kpis = {
    total: tasks.length,
    abertas: tasks.filter((t) => t.status === 'a_fazer').length,
    em_andamento: tasks.filter((t) => t.status === 'em_andamento').length,
    concluidas: tasks.filter((t) => t.status === 'concluido').length,
    atrasadas: open.filter((t) => t.is_late).length,
    vencem_hoje: open.filter((t) => t.due_date === today).length,
    proximas: open.filter((t) => t.tracking_status === 'Próxima do vencimento').length,
    aguardando_terceiros: open.filter((t) => TASK_WAITING.includes(t.status)).length,
    pedidos_andamento: summaries.pedidos.abertos,
    locacoes_ativas: summaries.locacoes.ativas,
    servicos_aguardando: summaries.servicos.aguardando_contratacao,
    fretes_andamento: summaries.fretes.em_andamento,
    nf_pendentes: summaries.fiscal.pendentes,
  };
  // Concluídas por semana (últimas 12)
  const weeks = [];
  for (let i = 11; i >= 0; i--) {
    const end = addDays(today, -7 * i);
    const start = addDays(end, -6);
    weeks.push({ label: start.slice(8, 10) + '/' + start.slice(5, 7), concluidas: tasks.filter((t) => t.completed_at && t.completed_at.slice(0, 10) >= start && t.completed_at.slice(0, 10) <= end).length,
      abertas: tasks.filter((t) => t.opened_at.slice(0, 10) >= start && t.opened_at.slice(0, 10) <= end).length });
  }
  const created = groupByMonth(tasks.map((t) => t.opened_at));
  const done = groupByMonth(tasks.filter((t) => t.status === 'concluido').map((t) => t.completed_at));
  const monthly = created.map((m, i) => {
    const doneMonth = tasks.filter((t) => t.status === 'concluido' && t.completed_at?.slice(0, 7) === m.key);
    const onTime = doneMonth.filter((t) => t.days_late === 0).length;
    return { label: m.label, abertas: m.count, concluidas: done[i].count, no_prazo: doneMonth.length ? Math.round(onTime / doneMonth.length * 100) : null };
  });
  const byStatus = TASK_STATUSES.map((s) => ({ key: s.key, label: s.label, color: s.color, value: tasks.filter((t) => t.status === s.key).length }));
  const catMap = new Map();
  for (const t of tasks) {
    const k = t.category_name || 'Sem categoria';
    const c = catMap.get(k) || { label: k, color: t.category_color || '#94a3b8', value: 0 };
    c.value++; catMap.set(k, c);
  }
  const users = req.isCoord
    ? db.prepare('SELECT * FROM users WHERE active=1 AND (@d IS NULL OR departamento=@d) ORDER BY name').all({ d: q.departamento || null })
    : [db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id)];
  const range = { from: q.from || addDays(today, -30), to: q.to || today };
  const perf = userPerformance(users.filter((u) => !q.user_id || u.id === Number(q.user_id)), range.from, range.to, { project_id: q.project_id, category_id: q.category_id, priority: q.priority });
  // Gargalos
  const stalledProcesses = [];
  for (const m of Object.values(MODULES)) {
    for (const row of listModule(m, { ...processFilter, flag: 'abertos' })) {
      const bad = row.flags.filter((f) => ['atrasado', 'sem_atualizacao', 'nao_lancada', 'divergencia', 'ocorrencia', 'contrato_vencido'].includes(f.key));
      if (bad.length) stalledProcesses.push({ module: m.key, module_label: m.singular, id: row.id, title: moduleTitle(m, row), owner: row[`${m.ownerField}_label`], flags: bad, days: row.days_without_update });
    }
  }
  stalledProcesses.sort((a, b) => (b.days || 0) - (a.days || 0));
  const projects = db.prepare(`SELECT p.id, p.name FROM projects p WHERE p.status='Ativo'`).all().map((p) => {
    const pt = open.filter((t) => t.project_id === p.id);
    return { ...p, abertas: pt.length, atrasadas: pt.filter((t) => t.is_late).length };
  }).filter((p) => p.abertas).sort((a, b) => b.atrasadas - a.atrasadas || b.abertas - a.abertas).slice(0, 8);
  res.json({
    kpis, summaries, weeks, monthly, byStatus, byCategory: [...catMap.values()].sort((a, b) => b.value - a.value),
    perUser: perf.filter((p) => p.atribuidas || p.pendentes).map((p) => ({ name: p.name, concluidas: p.concluidas, pendentes: p.pendentes, atrasadas: p.atrasadas, no_prazo: p.no_prazo, fora_prazo: p.fora_prazo, indice: p.indice })),
    range, bottlenecks: { processes: stalledProcesses.slice(0, 15), projects, lateTasks: open.filter((t) => t.is_late).sort((a, b) => b.days_late - a.days_late).slice(0, 10) },
  });
});

// ---------- Minha central do dia ----------
r.get('/day', (req, res) => {
  const uid = req.isCoord && req.query.user_id ? Number(req.query.user_id) : req.user.id;
  const today = todayStr();
  const tasks = db.prepare(`${TASK_SELECT} WHERE t.assignee_id=? AND t.status IN (${OPEN})`).all(uid).map((t) => enrichTask(t, today));
  const followups = listModule(MODULES.pedidos, { owner_id: uid, flag: 'abertos' }).filter((p) => p.next_followup && p.next_followup <= addDays(today, 0));
  const planned = db.prepare(`SELECT pa.*, s.name supplier_name FROM planned_activities pa LEFT JOIN suppliers s ON s.id=pa.supplier_id
    WHERE pa.user_id=? AND (pa.date=? OR (pa.date<? AND pa.done=0)) ORDER BY pa.done, pa.date, pa.time`).all(uid, today, today);
  const appointments = db.prepare(`SELECT * FROM appointments WHERE user_id=? AND date(start_at) BETWEEN ? AND ? ORDER BY start_at`).all(uid, today, addDays(today, 7));
  const alerts = [];
  for (const m of Object.values(MODULES)) {
    for (const row of listModule(m, { owner_id: uid, flag: 'abertos' })) {
      for (const f of row.flags.filter((x) => x.key !== 'followup')) alerts.push({ module: m.key, module_label: m.singular, id: row.id, title: moduleTitle(m, row), flag: f });
    }
  }
  const upcoming = [];
  for (const m of Object.values(MODULES)) {
    for (const c of m.calendar) {
      for (const row of listModule(m, { owner_id: uid, flag: 'abertos' })) {
        const d = row[c.field];
        if (d && d > today && d <= addDays(today, 7)) upcoming.push({ date: d, label: c.label, title: moduleTitle(m, row), link: `/processos/${m.key}/${row.id}` });
      }
    }
  }
  for (const t of tasks) if (t.due_date && t.due_date > today && t.due_date <= addDays(today, 7)) upcoming.push({ date: t.due_date, label: 'Prazo de tarefa', title: `${t.code} — ${t.title}`, link: `/tarefas/${t.id}` });
  upcoming.sort((a, b) => a.date.localeCompare(b.date));
  const diary = db.prepare('SELECT closed_at FROM diary_entries WHERE user_id=? AND date=?').get(uid, today);
  res.json({
    today,
    overdue: tasks.filter((t) => t.is_late).sort((a, b) => b.days_late - a.days_late),
    dueToday: tasks.filter((t) => t.due_date === today),
    inProgress: tasks.filter((t) => t.status === 'em_andamento' && t.due_date !== today && !t.is_late),
    waiting: tasks.filter((t) => TASK_WAITING.includes(t.status)),
    followups, planned, appointments, alerts, upcoming: upcoming.slice(0, 30),
    dayClosed: !!diary?.closed_at,
    counts: { open: tasks.length },
  });
});

// ---------- Desempenho ----------
r.get('/performance', (req, res) => {
  const { from, to } = req.query.from && req.query.to ? req.query : periodRange(req.query.period || 'mes');
  let users = db.prepare('SELECT * FROM users WHERE active=1 ORDER BY name').all();
  if (!req.isCoord) users = users.filter((u) => u.id === req.user.id);
  const rows = userPerformance(users, from, to);
  const team = {
    atribuidas: rows.reduce((a, r) => a + r.atribuidas, 0),
    concluidas: rows.reduce((a, r) => a + r.concluidas, 0),
    atrasadas: rows.reduce((a, r) => a + r.atrasadas, 0),
    pendentes: rows.reduce((a, r) => a + r.pendentes, 0),
    no_prazo: rows.reduce((a, r) => a + r.no_prazo, 0),
  };
  team.taxa_conclusao = team.atribuidas ? +(team.concluidas / team.atribuidas * 100).toFixed(1) : null;
  team.cumprimento_prazo = team.concluidas ? +(team.no_prazo / team.concluidas * 100).toFixed(1) : null;
  const goals = db.prepare('SELECT * FROM goals').all();
  // série mensal do usuário selecionado
  let series = null;
  const uid = req.query.user_id ? Number(req.query.user_id) : (req.isCoord ? null : req.user.id);
  if (uid && (req.isCoord || uid === req.user.id)) {
    const tasks = loadTasks({ user_id: uid }).filter((t) => t.status === 'concluido' && !t.metrics_excluded);
    const months = groupByMonth(tasks.map((t) => t.completed_at), 12);
    series = months.map((m) => {
      const ms = tasks.filter((t) => t.completed_at.slice(0, 7) === m.key);
      const on = ms.filter((t) => t.days_late === 0).length;
      return { label: m.label, concluidas: ms.length, no_prazo: ms.length ? Math.round(on / ms.length * 100) : null };
    });
  }
  res.json({ from, to, rows, team, goals, series });
});

// ---------- Calendário integrado ----------
r.get('/calendar', (req, res) => {
  const from = req.query.from || addDays(todayStr(), -31);
  const to = req.query.to || addDays(todayStr(), 62);
  const uid = req.isCoord ? (req.query.user_id ? Number(req.query.user_id) : null) : req.user.id;
  const ev = [];
  const scope = uid ? 'AND t.assignee_id=@uid' : '';
  for (const t of db.prepare(`${TASK_SELECT} WHERE t.due_date BETWEEN @from AND @to ${scope} AND t.status NOT IN ('cancelado')`).all({ from, to, uid }).map((x) => enrichTask(x)))
    ev.push({ key: `t${t.id}`, date: t.due_date, title: `${t.code} ${t.title}`, category: 'tarefas', done: t.status === 'concluido', late: t.is_late, owner: t.assignee_name, link: `/tarefas/${t.id}` });
  for (const m of Object.values(MODULES)) {
    const rows = listModule(m, uid ? { owner_id: uid } : {});
    for (const c of m.calendar) for (const row of rows) {
      const d = row[c.field];
      if (d && d >= from && d <= to) ev.push({ key: `${m.key}${row.id}${c.field}`, date: d, title: `${c.label}: ${moduleTitle(m, row)}`, category: c.category, done: row.closed, late: row.flags.some((f) => f.key === 'atrasado'), owner: row[`${m.ownerField}_label`], link: `/processos/${m.key}/${row.id}` });
    }
    if (m.key === 'pedidos') {
      for (const e of db.prepare(`SELECT e.*, o.number FROM process_events e JOIN purchase_orders o ON o.id=e.entity_id WHERE e.entity_type='purchase_order' AND e.event_date BETWEEN ? AND ? ${uid ? 'AND e.user_id=' + uid : ''}`).all(from, to))
        ev.push({ key: `fu${e.id}`, date: e.event_date, title: `Follow-up realizado: Pedido ${e.number}`, category: 'followups', done: true, link: `/processos/pedidos/${e.entity_id}` });
    }
    if (m.key === 'fiscal') {
      for (const row of rows.filter((x) => x.flags.some((f) => ['nao_lancada', 'conferencia', 'divergencia'].includes(f.key)) && x.received_at)) {
        const d = row.received_at >= from ? row.received_at : todayStr();
        if (d <= to) ev.push({ key: `fi${row.id}`, date: d, title: `Pendência fiscal: ${moduleTitle(m, row)}`, category: 'fiscal', late: true, owner: row.owner_id_label, link: `/processos/fiscal/${row.id}` });
      }
    }
  }
  for (const p of db.prepare(`SELECT * FROM planned_activities WHERE date BETWEEN ? AND ? ${uid ? 'AND user_id=' + uid : ''}`).all(from, to))
    ev.push({ key: `pa${p.id}`, date: p.date, time: p.time, title: `${p.kind}: ${p.description}`, category: 'agenda', done: !!p.done, link: `/diario?date=${p.date}` });
  for (const a of db.prepare(`SELECT * FROM appointments WHERE date(start_at) BETWEEN ? AND ? ${uid ? 'AND user_id=' + uid : ''}`).all(from, to))
    ev.push({ key: `ap${a.id}`, id: a.id, date: a.start_at.slice(0, 10), time: a.start_at.slice(11, 16), title: a.title, category: 'reunioes', location: a.location, link: null, appointment: true });
  res.json(ev);
});

// ---------- Painel do projeto ----------
r.get('/projects/:id/overview', (req, res) => {
  const p = db.prepare('SELECT p.*, u.name manager_name FROM projects p LEFT JOIN users u ON u.id=p.manager_id WHERE p.id=?').get(req.params.id);
  if (!p) notFound();
  const members = db.prepare('SELECT u.id, u.name, u.avatar_color, u.cargo FROM project_members pm JOIN users u ON u.id=pm.user_id WHERE pm.project_id=?').all(p.id);
  const tasks = loadTasks({ project_id: p.id }).filter((t) => req.isCoord || t.assignee_id === req.user.id || t.creator_id === req.user.id);
  const open = tasks.filter((t) => TASK_OPEN.includes(t.status));
  const modules = {};
  for (const m of Object.values(MODULES)) {
    const rows = listModule(m, { project_id: p.id });
    modules[m.key] = { summary: moduleSummary(m, rows), rows: rows.slice(0, 50).map((x) => ({ id: x.id, title: moduleTitle(m, x), status: x[m.statusField], owner: x[`${m.ownerField}_label`], flags: x.flags, due: m.dueField ? x[m.dueField] : null, closed: x.closed })) };
  }
  const done = tasks.filter((t) => t.status === 'concluido');
  const history = db.prepare(`SELECT a.*, u.name user_name FROM audit_log a LEFT JOIN users u ON u.id=a.user_id
    WHERE (a.entity_type='task' AND a.entity_id IN (SELECT id FROM tasks WHERE project_id=@p))
    OR (a.entity_type='purchase_order' AND a.entity_id IN (SELECT id FROM purchase_orders WHERE project_id=@p))
    OR (a.entity_type='rental' AND a.entity_id IN (SELECT id FROM rentals WHERE project_id=@p))
    OR (a.entity_type='service' AND a.entity_id IN (SELECT id FROM services WHERE project_id=@p))
    OR (a.entity_type='freight' AND a.entity_id IN (SELECT id FROM freights WHERE project_id=@p))
    OR (a.entity_type='fiscal_doc' AND a.entity_id IN (SELECT id FROM fiscal_docs WHERE project_id=@p))
    OR (a.entity_type='project' AND a.entity_id=@p)
    ORDER BY a.id DESC LIMIT 60`).all({ p: p.id });
  res.json({
    project: p, members, modules, history,
    tasks: open.sort((a, b) => (a.due_date || '9').localeCompare(b.due_date || '9')),
    indicators: {
      abertas: open.length, atrasadas: open.filter((t) => t.is_late).length,
      concluidas: done.length, no_prazo: done.length ? Math.round(done.filter((t) => t.days_late === 0).length / done.length * 100) : null,
      sem_atualizacao: open.filter((t) => t.stale).length,
    },
  });
});

export default r;
