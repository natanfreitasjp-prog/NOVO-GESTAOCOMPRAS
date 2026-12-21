import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Plus, Pencil } from 'lucide-react';
import { api } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { fmtDateTime } from '../lib/format';
import { PageHeader, DataTable, Spinner, Avatar, Chip, Modal, Field } from '../components/ui';

const COLORS = ['#6366f1', '#0ea5e9', '#14b8a6', '#f59e0b', '#ef4444', '#a855f7', '#ec4899', '#84cc16', '#f97316', '#64748b'];

function UserForm({ u, onClose, onSaved }) {
  const { projects, toast, loadRefs } = useApp();
  const [f, setF] = useState(u ? { ...u, password: '' } : { role: 'colaborador', departamento: 'Compras e Suprimentos', active: 1, project_ids: [], avatar_color: COLORS[1] });
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const toggleProject = (id) => setF({ ...f, project_ids: f.project_ids?.includes(id) ? f.project_ids.filter((x) => x !== id) : [...(f.project_ids || []), id] });
  const save = async () => {
    try {
      const body = { ...f };
      if (u && !body.password) delete body.password;
      if (u) await api.put(`/api/users/${u.id}`, body); else await api.post('/api/users', body);
      toast('Usuário salvo'); loadRefs(); onSaved();
    } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <Modal open onClose={onClose} title={u ? 'Editar usuário' : 'Novo usuário'} size="lg" footer={<button className="btn-primary" onClick={save}>Salvar</button>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Nome *"><input className="input" value={f.name || ''} onChange={set('name')} /></Field>
        <Field label="E-mail (login) *"><input type="email" className="input" value={f.email || ''} onChange={set('email')} /></Field>
        <Field label="Cargo"><input className="input" value={f.cargo || ''} onChange={set('cargo')} /></Field>
        <Field label="Departamento"><input className="input" value={f.departamento || ''} onChange={set('departamento')} /></Field>
        <Field label="Perfil de acesso"><select className="input" value={f.role} onChange={set('role')}><option value="colaborador">Colaborador</option><option value="coordenador">Coordenador / Administrador</option></select></Field>
        <Field label="Status"><select className="input" value={f.active ? '1' : '0'} onChange={(e) => setF({ ...f, active: e.target.value === '1' ? 1 : 0 })}><option value="1">Ativo</option><option value="0">Inativo</option></select></Field>
        <Field label={u ? 'Nova senha (deixe em branco para manter)' : 'Senha inicial * (mín. 8)'}><input type="password" className="input" value={f.password || ''} onChange={set('password')} autoComplete="new-password" /></Field>
        <Field label="Foto (URL, opcional)"><input className="input" value={f.avatar_url || ''} onChange={set('avatar_url')} placeholder="https://…" /></Field>
        <Field label="Cor do avatar" className="sm:col-span-2">
          <div className="flex gap-2">{COLORS.map((c) => <button key={c} type="button" onClick={() => setF({ ...f, avatar_color: c })} className={`h-7 w-7 rounded-full cursor-pointer ${f.avatar_color === c ? 'ring-2 ring-offset-2 ring-slate-400' : ''}`} style={{ background: c }} />)}</div>
        </Field>
        <Field label="Projetos vinculados" className="sm:col-span-2">
          <div className="flex flex-wrap gap-2">
            {projects.map((p) => <button key={p.id} type="button" onClick={() => toggleProject(p.id)} className={`chip border cursor-pointer ${f.project_ids?.includes(p.id) ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10' : 'border-slate-300 text-slate-500 dark:border-slate-700'}`}>{p.name}</button>)}
            {!projects.length && <span className="text-xs text-slate-400">Nenhum projeto cadastrado</span>}
          </div>
        </Field>
      </div>
    </Modal>
  );
}

export default function Team() {
  const { isCoord } = useApp();
  const { data, loading, reload } = useFetch('/api/users');
  const [form, setForm] = useState(null);
  const nav = useNavigate();
  const open = async (u) => { const full = await api.get(`/api/users/${u.id}`); setForm(full); };
  const cols = [
    { key: 'name', label: 'Colaborador', render: (u) => <span className="flex items-center gap-2"><Avatar name={u.name} color={u.avatar_color} url={u.avatar_url} size={30} /><span><b className="font-medium">{u.name}</b><span className="block text-xs text-slate-400">{u.email}</span></span></span> },
    { key: 'cargo', label: 'Cargo' }, { key: 'departamento', label: 'Departamento' },
    { key: 'role', label: 'Perfil', render: (u) => <Chip tone={u.role === 'coordenador' ? 'violet' : 'blue'}>{u.role === 'coordenador' ? 'Coordenador' : 'Colaborador'}</Chip> },
    { key: 'active', label: 'Status', render: (u) => <Chip tone={u.active ? 'green' : 'slate'}>{u.active ? 'Ativo' : 'Inativo'}</Chip> },
    { key: 'open_tasks', label: 'Tarefas abertas', render: (u) => <b>{u.open_tasks}</b> },
    { key: 'late_tasks', label: 'Atrasadas', render: (u) => (u.late_tasks ? <Chip tone="red">{u.late_tasks}</Chip> : 0) },
    { key: 'projects', label: 'Projetos', render: (u) => <span className="block max-w-xs truncate text-xs">{u.projects || '—'}</span> },
    ...(isCoord ? [{ key: 'last_login_at', label: 'Último acesso', render: (u) => fmtDateTime(u.last_login_at) },
      { key: 'actions', label: '', sortable: false, render: (u) => <button className="btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); open(u); }}><Pencil size={14} /></button> }] : []),
  ];
  return (
    <div>
      <PageHeader title="Equipe e usuários" icon={Users} subtitle="Colaboradores, perfis de acesso, carga de trabalho e projetos vinculados">
        {isCoord && <button className="btn-primary" onClick={() => setForm({})}><Plus size={16} /> Novo usuário</button>}
      </PageHeader>
      {loading && !data ? <Spinner /> : <DataTable columns={cols} rows={data} onRowClick={(u) => nav(`/desempenho?user=${u.id}`)} initialSort={{ key: 'open_tasks', dir: 'desc' }} />}
      <p className="mt-2 text-xs text-slate-400">Clique em um colaborador para ver seu desempenho.</p>
      {form && <UserForm u={form.id ? form : null} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload(); }} />}
    </div>
  );
}
