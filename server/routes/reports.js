import { Router } from 'express';
import { sendTable } from '../services/export.js';
import { db, todayStr } from '../db.js';
import { requireCoord, bad } from '../auth.js';
import { MODULES, TASK_STATUSES, TASK_OPEN, moduleTitle } from '../modules.js';
import { loadTasks, userPerformance, periodRange } from '../services/metrics.js';
import { listModule } from '../services/processes.js';
import { audit } from '../services/audit.js';

const r = Router();
r.use(requireCoord);

const st = (k) => TASK_STATUSES.find((s) => s.key === k)?.label || k;
const taskCols = [
  { key: 'code', label: 'Código' }, { key: 'title', label: 'Título' }, { key: 'assignee_name', label: 'Responsável' },
  { key: 'status_label', label: 'Status' }, { key: 'priority', label: 'Prioridade' }, { key: 'project_name', label: 'Projeto' },
  { key: 'due_date', label: 'Prazo', type: 'date' }, { key: 'tracking_status', label: 'Acompanhamento' }, { key: 'days_late', label: 'Dias de atraso', type: 'number' },
];
const perfCols = [
  { key: 'name', label: 'Colaborador' }, { key: 'atribuidas', label: 'Atribuídas', type: 'number' }, { key: 'concluidas', label: 'Concluídas', type: 'number' },
  { key: 'em_andamento', label: 'Em andamento', type: 'number' }, { key: 'pendentes', label: 'Pendentes', type: 'number' }, { key: 'atrasadas', label: 'Atrasadas', type: 'number' },
  { key: 'no_prazo', label: 'No prazo', type: 'number' }, { key: 'fora_prazo', label: 'Fora do prazo', type: 'number' },
  { key: 'taxa_conclusao', label: '% Conclusão', type: 'number' }, { key: 'cumprimento_prazo', label: '% Prazo', type: 'number' },
  { key: 'tempo_medio', label: 'Tempo médio (d)', type: 'number' }, { key: 'atividades', label: 'Atividades', type: 'number' },
  { key: 'sem_atualizacao', label: 'Sem atualização', type: 'number' }, { key: 'indice', label: 'Índice', type: 'number' },
];
function procCols(mod) {
  return [{ key: '_title', label: mod.singular }, ...mod.fields.filter((f) => f.list && f.name !== mod.titleField).map((f) => ({
    key: ['user', 'supplier', 'project', 'purchase_order', 'freight'].includes(f.type) ? `${f.name}_label` : f.name,
    label: f.label, type: f.type === 'money' ? 'money' : f.type === 'date' ? 'date' : undefined,
  })), { key: '_flags', label: 'Alertas' }];
}
function procRows(mod, filters) {
  return listModule(mod, filters).map((x) => ({ ...x, _title: moduleTitle(mod, x), _flags: x.flags.map((f) => f.label).join(', ') }));
}

export const REPORTS = {
  produtividade_individual: { label: 'Produtividade individual', needsUser: true },
  produtividade_equipe: { label: 'Produtividade da equipe' },
  tarefas_atrasadas: { label: 'Tarefas atrasadas' },
  tarefas_concluidas: { label: 'Tarefas concluídas no período' },
  pendencias_colaborador: { label: 'Pendências por colaborador' },
  pedidos_atraso: { label: 'Pedidos em atraso' },
  locacoes_ativas: { label: 'Locações ativas' },
  contratacoes_andamento: { label: 'Contratações em andamento' },
  fretes_pendentes: { label: 'Fretes pendentes' },
  nf_nao_lancadas: { label: 'Notas fiscais não lançadas' },
  atividades_projeto: { label: 'Atividades por projeto' },
};

function build(key, q) {
  const { from, to } = q.from && q.to ? q : periodRange(q.period || 'mes');
  const filters = { user_id: q.user_id, project_id: q.project_id, category_id: q.category_id, priority: q.priority };
  const users = db.prepare('SELECT * FROM users WHERE active=1 ORDER BY name').all();
  const period = `${from.split('-').reverse().join('/')} a ${to.split('-').reverse().join('/')}`;
  const tasks = () => loadTasks(filters).map((t) => ({ ...t, status_label: st(t.status) }));
  switch (key) {
    case 'produtividade_individual': {
      if (!q.user_id) bad('Selecione o colaborador');
      return { title: 'Produtividade individual', subtitle: period, columns: perfCols, rows: userPerformance(users.filter((u) => u.id === Number(q.user_id)), from, to, filters) };
    }
    case 'produtividade_equipe': return { title: 'Produtividade da equipe', subtitle: period, columns: perfCols, rows: userPerformance(users, from, to, filters) };
    case 'tarefas_atrasadas': return { title: 'Tarefas atrasadas', subtitle: `Posição em ${todayStr().split('-').reverse().join('/')}`, columns: taskCols, rows: tasks().filter((t) => t.is_late).sort((a, b) => b.days_late - a.days_late) };
    case 'tarefas_concluidas': return { title: 'Tarefas concluídas no período', subtitle: period,
      columns: [...taskCols.slice(0, 3), { key: 'completed_at', label: 'Concluída em', type: 'date' }, { key: 'due_date', label: 'Prazo', type: 'date' }, { key: 'tracking_status', label: 'Resultado' }, { key: 'execution_days', label: 'Execução (d)', type: 'number' }],
      rows: tasks().filter((t) => t.status === 'concluido' && t.completed_at.slice(0, 10) >= from && t.completed_at.slice(0, 10) <= to) };
    case 'pendencias_colaborador': {
      const open = tasks().filter((t) => TASK_OPEN.includes(t.status));
      return { title: 'Pendências por colaborador', subtitle: `Posição em ${todayStr().split('-').reverse().join('/')}`,
        columns: [{ key: 'assignee_name', label: 'Colaborador' }, ...taskCols.filter((c) => !['assignee_name'].includes(c.key))],
        rows: open.sort((a, b) => (a.assignee_name || '').localeCompare(b.assignee_name || '') || (a.due_date || '9').localeCompare(b.due_date || '9')) };
    }
    case 'pedidos_atraso': return { title: 'Pedidos em atraso', subtitle: period, columns: procCols(MODULES.pedidos), rows: procRows(MODULES.pedidos, { project_id: q.project_id, owner_id: q.user_id, flag: 'atrasado' }) };
    case 'locacoes_ativas': {
      const mod = MODULES.locacoes;
      return { title: 'Locações ativas', subtitle: todayStr().split('-').reverse().join('/'), columns: procCols(mod),
        rows: procRows(mod, { project_id: q.project_id, owner_id: q.user_id }).filter((x) => mod.statuses.find((s) => s.label === x.status)?.active) };
    }
    case 'contratacoes_andamento': return { title: 'Contratações em andamento', subtitle: todayStr().split('-').reverse().join('/'), columns: procCols(MODULES.servicos), rows: procRows(MODULES.servicos, { project_id: q.project_id, owner_id: q.user_id, flag: 'abertos' }) };
    case 'fretes_pendentes': return { title: 'Fretes pendentes', subtitle: todayStr().split('-').reverse().join('/'), columns: procCols(MODULES.fretes), rows: procRows(MODULES.fretes, { project_id: q.project_id, owner_id: q.user_id, flag: 'abertos' }) };
    case 'nf_nao_lancadas': return { title: 'Notas fiscais não lançadas', subtitle: todayStr().split('-').reverse().join('/'), columns: procCols(MODULES.fiscal), rows: procRows(MODULES.fiscal, { project_id: q.project_id, owner_id: q.user_id, flag: 'abertos' }) };
    case 'atividades_projeto': {
      const projects = db.prepare('SELECT * FROM projects WHERE (? IS NULL OR id=?) ORDER BY name').all(q.project_id || null, q.project_id || null);
      const all = tasks();
      const rows = projects.map((p) => {
        const pt = all.filter((t) => t.project_id === p.id);
        const cnt = (mod, flag) => listModule(mod, { project_id: p.id, flag }).length;
        return { name: p.name, client: p.client, abertas: pt.filter((t) => TASK_OPEN.includes(t.status)).length, atrasadas: pt.filter((t) => t.is_late).length,
          concluidas: pt.filter((t) => t.status === 'concluido' && t.completed_at.slice(0, 10) >= from && t.completed_at.slice(0, 10) <= to).length,
          pedidos: cnt(MODULES.pedidos, 'abertos'), locacoes: cnt(MODULES.locacoes, 'abertos'), servicos: cnt(MODULES.servicos, 'abertos'),
          fretes: cnt(MODULES.fretes, 'abertos'), fiscais: cnt(MODULES.fiscal, 'abertos') };
      });
      return { title: 'Atividades por projeto', subtitle: period, rows, columns: [
        { key: 'name', label: 'Projeto' }, { key: 'client', label: 'Cliente' }, { key: 'abertas', label: 'Tarefas abertas', type: 'number' },
        { key: 'atrasadas', label: 'Atrasadas', type: 'number' }, { key: 'concluidas', label: 'Concluídas no período', type: 'number' },
        { key: 'pedidos', label: 'Pedidos abertos', type: 'number' }, { key: 'locacoes', label: 'Locações', type: 'number' },
        { key: 'servicos', label: 'Contratações', type: 'number' }, { key: 'fretes', label: 'Fretes', type: 'number' }, { key: 'fiscais', label: 'Docs fiscais', type: 'number' }] };
    }
    default: bad('Relatório inexistente');
  }
}

r.get('/', (req, res) => res.json(REPORTS));

r.get('/:key', async (req, res) => {
  const rep = build(req.params.key, req.query);
  const format = req.query.format || 'json';
  const fname = `${req.params.key}-${todayStr()}`;
  if (format === 'json') return res.json(rep);
  audit('report', null, req.user.id, 'exportacao', rep.title, null, format);
  return sendTable(res, rep, format, fname, req.user.name);
});

export default r;
