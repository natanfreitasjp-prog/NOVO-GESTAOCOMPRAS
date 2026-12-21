import { useMemo, useState } from 'react';
import { Columns3, Plus, EyeOff, Eye } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { PageHeader, Spinner, UserSelect, ProjectSelect, PrioritySelect, CategorySelect, Modal, Field } from '../components/ui';
import { TaskCard } from '../components/TaskRow';
import { useTaskUI } from '../components/Layout';

export default function Kanban() {
  const { isCoord, meta, user, toast, bump } = useApp();
  const [f, setF] = useState({ assignee_id: isCoord ? null : user.id });
  const [showClosed, setShowClosed] = useState(false);
  const [q, setQ] = useState('');
  const { data, loading, setData } = useFetch(`/api/tasks${qs({ ...f, include_subtasks: '1' })}`);
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const [cancel, setCancel] = useState(null);
  const { newTask } = useTaskUI();
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const columns = meta.taskStatuses.filter((s) => showClosed || !['cancelado'].includes(s.key));
  const grouped = useMemo(() => {
    const g = Object.fromEntries(columns.map((c) => [c.key, []]));
    const s = q.toLowerCase();
    for (const t of data || []) {
      if (s && !`${t.code} ${t.title} ${t.project_name || ''} ${t.supplier_name || ''}`.toLowerCase().includes(s)) continue;
      if (t.status === 'concluido' && !showClosed && t.completed_at && (Date.now() - new Date(t.completed_at.replace(' ', 'T')).getTime()) > 14 * 86400000) continue;
      g[t.status]?.push(t);
    }
    return g;
  }, [data, columns, q, showClosed]);

  const move = async (task, status, extra = {}) => {
    if (task.status === status) return;
    const prev = data;
    setData(data.map((t) => (t.id === task.id ? { ...t, status } : t)));
    try {
      if (status === 'cancelado' || extra.cancel_reason) await api.put(`/api/tasks/${task.id}`, { status, ...extra });
      else await api.patch(`/api/tasks/${task.id}/move`, { status });
      bump();
    } catch (e) { setData(prev); toast(e.message, 'error'); }
  };

  return (
    <div className="flex h-full flex-col">
      <PageHeader title="Quadro Kanban" subtitle="Arraste os cartões entre as colunas para atualizar o status" icon={Columns3}>
        <button className="btn-outline" onClick={() => setShowClosed(!showClosed)}>{showClosed ? <EyeOff size={15} /> : <Eye size={15} />} {showClosed ? 'Ocultar antigas/canceladas' : 'Mostrar todas'}</button>
        <button className="btn-primary" onClick={() => newTask({})}><Plus size={16} /> Nova tarefa</button>
      </PageHeader>
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-5">
        <input className="input" placeholder="Filtrar cartões…" value={q} onChange={(e) => setQ(e.target.value)} />
        {isCoord ? <UserSelect value={f.assignee_id} onChange={set('assignee_id')} includeEmpty="Toda a equipe" activeOnly={false} />
          : <select className="input" value={f.assignee_id ? 'me' : 'all'} onChange={(e) => set('assignee_id')(e.target.value === 'me' ? user.id : null)}><option value="me">Atribuídas a mim</option><option value="all">Minhas e criadas por mim</option></select>}
        <ProjectSelect value={f.project_id} onChange={set('project_id')} includeEmpty="Todos os projetos" />
        <PrioritySelect value={f.priority} onChange={set('priority')} includeEmpty="Todas as prioridades" />
        <CategorySelect value={f.category_id} onChange={set('category_id')} includeEmpty="Todas as categorias" />
      </div>
      {loading && !data ? <Spinner /> : (
        <div className="flex flex-1 gap-3 overflow-x-auto pb-3">
          {columns.map((c) => (
            <div key={c.key}
              onDragOver={(e) => { e.preventDefault(); setOver(c.key); }} onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                e.preventDefault(); setOver(null);
                if (!drag) return;
                if (c.key === 'cancelado') setCancel({ task: drag, reason: '' }); else move(drag, c.key);
                setDrag(null);
              }}
              className={`flex w-72 shrink-0 flex-col rounded-xl bg-slate-100/70 transition dark:bg-slate-800/40 ${over === c.key ? 'ring-2 ring-brand-500' : ''}`}>
              <div className="flex items-center gap-2 px-3 py-2.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
                <span className="text-sm font-semibold">{c.label}</span>
                <span className="ml-auto rounded-full bg-white px-2 text-xs font-semibold text-slate-500 dark:bg-slate-900">{grouped[c.key]?.length || 0}</span>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto px-2 pb-2" style={{ maxHeight: 'calc(100vh - 290px)' }}>
                {grouped[c.key]?.map((t) => <TaskCard key={t.id} t={t} draggable onDragStart={() => setDrag(t)} />)}
                {!grouped[c.key]?.length && <div className="rounded-lg border-2 border-dashed border-slate-200 p-4 text-center text-xs text-slate-400 dark:border-slate-700">Arraste tarefas para cá</div>}
              </div>
            </div>
          ))}
        </div>
      )}
      {cancel && (
        <Modal open onClose={() => setCancel(null)} title={`Cancelar ${cancel.task.code}`} size="sm"
          footer={<button className="btn-danger" onClick={() => { move(cancel.task, 'cancelado', { cancel_reason: cancel.reason }); setCancel(null); }}>Cancelar tarefa</button>}>
          <Field label="Motivo do cancelamento"><textarea className="input" value={cancel.reason} onChange={(e) => setCancel({ ...cancel, reason: e.target.value })} /></Field>
        </Modal>
      )}
    </div>
  );
}
