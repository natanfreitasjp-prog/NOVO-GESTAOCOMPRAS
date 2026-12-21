import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ListTodo, Plus } from 'lucide-react';
import { useApp, useFetch } from '../lib/store';
import { qs } from '../lib/api';
import { fmtDate, TRACKING_TONE } from '../lib/format';
import { PageHeader, DataTable, Spinner, Chip, TaskStatusChip, PriorityChip, Avatar, UserSelect, ProjectSelect, CategorySelect, PrioritySelect, Tabs } from '../components/ui';
import { useTaskUI } from '../components/Layout';

export default function Tasks() {
  const { isCoord, meta, priority } = useApp();
  const [sp, setSp] = useSearchParams();
  const [scope, setScope] = useState(sp.get('assignee_id') ? 'todas' : 'minhas');
  const [f, setF] = useState({ flag: sp.get('flag') || '', assignee_id: sp.get('assignee_id') || '', status: '', open: '1' });
  const params = { ...f, mine: scope === 'minhas' ? '1' : undefined, assignee_id: scope === 'minhas' ? undefined : f.assignee_id };
  const { data, loading } = useFetch(`/api/tasks${qs(params)}`);
  const { openTask, newTask } = useTaskUI();
  const set = (k) => (v) => { setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v })); if (k === 'flag') setSp({}); };
  const cols = [
    { key: 'code', label: 'Nº', render: (t) => <span className="font-mono text-xs text-slate-500">{t.code}</span>, sortValue: (t) => t.id },
    { key: 'title', label: 'Tarefa', render: (t) => <div className="max-w-md"><div className="truncate font-medium">{t.title}</div>{t.project_name && <div className="truncate text-xs text-slate-400">{t.project_name}</div>}</div> },
    ...(scope !== 'minhas' ? [{ key: 'assignee_name', label: 'Responsável', render: (t) => <span className="flex items-center gap-1.5"><Avatar name={t.assignee_name} color={t.assignee_color} size={20} />{t.assignee_name}</span> }] : []),
    { key: 'status', label: 'Status', render: (t) => <TaskStatusChip status={t.status} />, sortValue: (t) => meta.taskStatuses.findIndex((s) => s.key === t.status) },
    { key: 'priority', label: 'Prioridade', render: (t) => <PriorityChip priority={t.priority} />, sortValue: (t) => priority(t.priority)?.sort },
    { key: 'category_name', label: 'Categoria' },
    { key: 'due_date', label: 'Prazo', render: (t) => fmtDate(t.due_date) },
    { key: 'tracking_status', label: 'Acompanhamento', render: (t) => <Chip tone={TRACKING_TONE[t.tracking_status]}>{t.tracking_status}{t.is_late ? ` (${t.days_late}d)` : ''}</Chip> },
    { key: 'percent', label: '%', render: (t) => `${t.percent}%` },
    { key: 'updated_at', label: 'Atualizada', render: (t) => fmtDate(t.updated_at) },
  ];
  return (
    <div>
      <PageHeader title="Minhas tarefas" subtitle="Lista com filtros, pesquisa e ordenação" icon={ListTodo}>
        <button className="btn-primary" onClick={() => newTask({})}><Plus size={16} /> Nova tarefa</button>
      </PageHeader>
      <div className="mb-3">
        <Tabs value={scope} onChange={setScope} tabs={[{ key: 'minhas', label: 'Atribuídas a mim' }, { key: 'todas', label: isCoord ? 'Todas da equipe' : 'Criadas por mim ou atribuídas' }]} />
      </div>
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">
        <select className="input" value={f.open} onChange={set('open')}><option value="1">Somente em aberto</option><option value="">Incluir concluídas/canceladas</option></select>
        <select className="input" value={f.flag} onChange={set('flag')}>
          <option value="">Todos os prazos</option><option value="atrasadas">Atrasadas</option><option value="hoje">Vencem hoje</option>
          <option value="proximas">Próximas do vencimento</option><option value="sem_atualizacao">Sem atualização</option>
        </select>
        <select className="input" value={f.status} onChange={set('status')}><option value="">Todos os status</option>{meta.taskStatuses.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
        <PrioritySelect value={f.priority} onChange={set('priority')} includeEmpty="Todas as prioridades" />
        <CategorySelect value={f.category_id} onChange={set('category_id')} includeEmpty="Todas as categorias" />
        <ProjectSelect value={f.project_id} onChange={set('project_id')} includeEmpty="Todos os projetos" />
        {scope !== 'minhas' && isCoord && <UserSelect value={f.assignee_id ? Number(f.assignee_id) : null} onChange={set('assignee_id')} includeEmpty="Todos os responsáveis" activeOnly={false} />}
      </div>
      {loading && !data ? <Spinner /> : <DataTable columns={cols} rows={data || []} onRowClick={(t) => openTask(t.id)} initialSort={{ key: 'due_date', dir: 'asc' }}
        rowClassName={(t) => (t.is_late ? 'bg-red-50/40 dark:bg-red-500/5' : '')} />}
    </div>
  );
}
