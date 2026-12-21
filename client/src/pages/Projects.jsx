import { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Building2, Plus, Pencil, ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { fmtPct } from '../lib/format';
import { PageHeader, Spinner, Chip, Modal, Field, UserSelect, Avatar, Kpi, Flags, ProcessStatusChip, Empty, ErrorBox, Tabs } from '../components/ui';
import TaskRow from '../components/TaskRow';
import { AuditList } from '../components/shared';
import { useTaskUI } from '../components/Layout';

function ProjectForm({ p, onClose, onSaved }) {
  const { users, toast, loadRefs } = useApp();
  const [f, setF] = useState(p ? { ...p } : { status: 'Ativo', member_ids: [] });
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const toggle = (id) => setF({ ...f, member_ids: f.member_ids?.includes(id) ? f.member_ids.filter((x) => x !== id) : [...(f.member_ids || []), id] });
  return (
    <Modal open onClose={onClose} title={p ? 'Editar projeto' : 'Novo projeto ou obra'} footer={<button className="btn-primary" onClick={async () => {
      try { if (p) await api.put(`/api/projects/${p.id}`, f); else await api.post('/api/projects', f); toast('Projeto salvo'); loadRefs(); onSaved(); } catch (e) { toast(e.message, 'error'); }
    }}>Salvar</button>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Código"><input className="input" value={f.code || ''} onChange={set('code')} /></Field>
        <Field label="Nome *"><input className="input" value={f.name || ''} onChange={set('name')} /></Field>
        <Field label="Cliente"><input className="input" value={f.client || ''} onChange={set('client')} /></Field>
        <Field label="Responsável"><UserSelect value={f.manager_id} onChange={set('manager_id')} /></Field>
        <Field label="Status"><select className="input" value={f.status} onChange={set('status')}><option>Ativo</option><option>Pausado</option><option>Concluído</option></select></Field>
        <Field label="Descrição" className="sm:col-span-2"><textarea className="input" value={f.description || ''} onChange={set('description')} /></Field>
        <Field label="Compradores vinculados" className="sm:col-span-2">
          <div className="flex flex-wrap gap-2">{users.filter((u) => u.active).map((u) => <button key={u.id} type="button" onClick={() => toggle(u.id)} className={`chip border cursor-pointer ${f.member_ids?.includes(u.id) ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10' : 'border-slate-300 text-slate-500 dark:border-slate-700'}`}>{u.name}</button>)}</div>
        </Field>
      </div>
    </Modal>
  );
}

export default function Projects() {
  const { isCoord } = useApp();
  const { data, loading, reload } = useFetch('/api/projects');
  const [form, setForm] = useState(false);
  const nav = useNavigate();
  return (
    <div>
      <PageHeader title="Projetos e obras" icon={Building2} subtitle="Painel consolidado por projeto">
        {isCoord && <button className="btn-primary" onClick={() => setForm(true)}><Plus size={16} /> Novo projeto</button>}
      </PageHeader>
      {loading && !data ? <Spinner /> : !data.length ? <Empty text="Nenhum projeto cadastrado" /> : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((p) => (
            <button key={p.id} onClick={() => nav(`/projetos/${p.id}`)} className="card p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md cursor-pointer">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1"><div className="text-xs text-slate-400">{p.code}</div><div className="truncate font-semibold">{p.name}</div><div className="text-xs text-slate-500">{p.client}</div></div>
                <Chip tone={p.status === 'Ativo' ? 'green' : 'slate'}>{p.status}</Chip>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <Chip tone="blue">{p.open_tasks} tarefas abertas</Chip>{p.late_tasks > 0 && <Chip tone="red">{p.late_tasks} atrasadas</Chip>}<Chip tone="slate">{p.open_orders} pedidos em andamento</Chip>
              </div>
              <div className="mt-3 truncate text-xs text-slate-400">Responsável: {p.manager_name || '—'} · {p.members || 'sem compradores vinculados'}</div>
            </button>
          ))}
        </div>
      )}
      {form && <ProjectForm onClose={() => setForm(false)} onSaved={() => { setForm(false); reload(); }} />}
    </div>
  );
}

export function ProjectPage() {
  const { id } = useParams();
  const { isCoord, meta } = useApp();
  const { data, loading, error, reload } = useFetch(`/api/insights/projects/${id}/overview`, [id]);
  const [edit, setEdit] = useState(null);
  const [tab, setTab] = useState('pedidos');
  const nav = useNavigate();
  const { newTask } = useTaskUI();
  if (error) return <ErrorBox error={error} />;
  if (loading && !data) return <Spinner />;
  const p = data.project;
  const ind = data.indicators;
  const m = data.modules;
  return (
    <div>
      <button className="btn-ghost btn-sm mb-2" onClick={() => nav('/projetos')}><ArrowLeft size={15} /> Projetos</button>
      <PageHeader title={p.name} icon={Building2} subtitle={`${p.code || ''} · Cliente: ${p.client || '—'} · Responsável: ${p.manager_name || '—'}`}>
        <button className="btn-outline" onClick={() => newTask({ project_id: p.id })}><Plus size={15} /> Tarefa</button>
        {isCoord && <button className="btn-outline" onClick={async () => setEdit({ ...p, member_ids: data.members.map((x) => x.id) })}><Pencil size={15} /> Editar</button>}
      </PageHeader>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm"><span className="text-slate-500">Compradores:</span>{data.members.map((u) => <span key={u.id} className="flex items-center gap-1"><Avatar name={u.name} color={u.avatar_color} size={22} />{u.name}</span>)}{!data.members.length && '—'}</div>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <Kpi label="Tarefas abertas" value={ind.abertas} />
        <Kpi label="Tarefas atrasadas" value={ind.atrasadas} color="#ef4444" />
        <Kpi label="Concluídas no prazo" value={fmtPct(ind.no_prazo)} color="#22c55e" />
        <Kpi label="Pedidos em andamento" value={m.pedidos.summary.abertos} color="#0ea5e9" onClick={() => setTab('pedidos')} />
        <Kpi label="Locações ativas" value={m.locacoes.summary.ativas} color="#f97316" onClick={() => setTab('locacoes')} />
        <Kpi label="Serviços em execução" value={m.servicos.summary.em_execucao} color="#a855f7" onClick={() => setTab('servicos')} />
        <Kpi label="Fretes pendentes" value={m.fretes.summary.em_andamento} color="#84cc16" onClick={() => setTab('fretes')} />
        <Kpi label="Docs fiscais pendentes" value={m.fiscal.summary.pendentes} color="#ec4899" onClick={() => setTab('fiscal')} />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="card xl:col-span-2">
          <div className="px-4 pt-2"><Tabs value={tab} onChange={setTab} tabs={['pedidos', 'locacoes', 'servicos', 'fretes', 'fiscal'].map((k) => ({ key: k, label: meta.modules[k].label, count: m[k].rows.length }))} /></div>
          <div className="max-h-[480px] overflow-y-auto p-2">
            {!m[tab].rows.length ? <Empty /> : m[tab].rows.map((r) => (
              <Link key={r.id} to={`/processos/${tab}/${r.id}`} className={`flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/40 ${r.closed ? 'opacity-60' : ''}`}>
                <span className="flex-1 truncate font-medium">{r.title}</span><span className="text-xs text-slate-400">{r.owner}</span>
                <ProcessStatusChip mod={meta.modules[tab]} value={r.status} /><Flags flags={r.flags} />
              </Link>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="border-b border-slate-200 px-4 py-3 section-title dark:border-slate-800">Tarefas abertas ({data.tasks.length})</div>
          <div className="max-h-[480px] overflow-y-auto p-1">{data.tasks.length ? data.tasks.map((t) => <TaskRow key={t.id} t={t} showAssignee />) : <Empty text="Nenhuma tarefa aberta" />}</div>
        </div>
        <div className="card p-4 xl:col-span-3">
          <div className="section-title mb-3">Histórico de atividades do projeto</div>
          <AuditList items={data.history} />
        </div>
      </div>
      {edit && <ProjectForm p={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </div>
  );
}
