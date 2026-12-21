import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarCheck, AlertTriangle, CalendarClock, PlayCircle, Hourglass, PhoneCall, ListChecks, Bell, CalendarDays, Moon, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { fmtDate, todayISO } from '../lib/format';
import { PageHeader, Spinner, Empty, Chip, Flags, UserSelect, Modal, Field, SupplierSelect } from '../components/ui';
import TaskRow from '../components/TaskRow';
import { useTaskUI } from '../components/Layout';
import { FollowupForm } from './ProcessDetail';

function Section({ title, icon: Icon, color, count, children, action }) {
  return (
    <div className="card">
      <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <Icon size={17} style={{ color }} /><span className="section-title">{title}</span>
        {count !== undefined && <span className="rounded-full bg-slate-100 px-2 text-xs font-semibold dark:bg-slate-800">{count}</span>}
        <span className="ml-auto">{action}</span>
      </div>
      <div className="max-h-80 overflow-y-auto p-1">{children}</div>
    </div>
  );
}

export function PlannedForm({ onClose, onSaved, defaults = {} }) {
  const { meta, toast } = useApp();
  const [f, setF] = useState({ date: todayISO(), kind: meta.plannedKinds[0], description: '', ...defaults });
  return (
    <Modal open onClose={onClose} title="Programar atividade" size="sm" footer={<button className="btn-primary" disabled={!f.description.trim()} onClick={async () => {
      try { await api.post('/api/planned', f); toast('Atividade programada'); onSaved(); } catch (e) { toast(e.message, 'error'); }
    }}>Programar</button>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tipo" className="col-span-2"><select className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{meta.plannedKinds.map((k) => <option key={k}>{k}</option>)}</select></Field>
        <Field label="Descrição" className="col-span-2"><input className="input" autoFocus value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Data"><input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Horário"><input type="time" className="input" value={f.time || ''} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        <Field label="Fornecedor" className="col-span-2"><SupplierSelect value={f.supplier_id} onChange={(v) => setF({ ...f, supplier_id: v })} /></Field>
      </div>
    </Modal>
  );
}

export default function DayCenter() {
  const { user, isCoord, meta, toast, bump } = useApp();
  const [uid, setUid] = useState(null);
  const { data, loading, reload } = useFetch(`/api/insights/day${uid ? `?user_id=${uid}` : ''}`);
  const [planned, setPlanned] = useState(false);
  const [fu, setFu] = useState(null);
  const nav = useNavigate();
  const { newTask } = useTaskUI();
  const own = !uid || uid === user.id;
  if (loading && !data) return <Spinner />;
  const d = data;
  const hello = new Date().getHours() < 12 ? 'Bom dia' : new Date().getHours() < 18 ? 'Boa tarde' : 'Boa noite';
  return (
    <div>
      <PageHeader title="Minha central do dia" icon={CalendarCheck}
        subtitle={`${hello}, ${user.name.split(' ')[0]}! ${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}`}>
        {isCoord && <UserSelect value={uid} onChange={setUid} includeEmpty="Minha central" className="w-56" />}
        {own && <button className="btn-outline" onClick={() => newTask({})}><Plus size={15} /> Tarefa</button>}
        {own && <button className="btn-outline" onClick={() => setPlanned(true)}><CalendarDays size={15} /> Programar atividade</button>}
        {own && <button className="btn-primary" onClick={() => nav('/diario?encerrar=1')}><Moon size={15} /> {d.dayClosed ? 'Dia encerrado — ver resumo' : 'Encerrar meu dia'}</button>}
      </PageHeader>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        {[['Atrasadas', d.overdue.length, 'text-red-600'], ['Vencem hoje', d.dueToday.length, 'text-amber-600'], ['Follow-ups hoje', d.followups.length, 'text-teal-600'],
          ['Atividades programadas', d.planned.filter((p) => !p.done).length, 'text-slate-700 dark:text-slate-200'], ['Alertas de processos', d.alerts.length, 'text-pink-600']].map(([l, v, c]) => (
          <div key={l} className="card p-3"><div className={`text-2xl font-bold ${c}`}>{v}</div><div className="text-xs text-slate-500">{l}</div></div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section title="Tarefas atrasadas" icon={AlertTriangle} color="#ef4444" count={d.overdue.length}>
          {d.overdue.length ? d.overdue.map((t) => <TaskRow key={t.id} t={t} />) : <Empty text="Nenhuma tarefa atrasada 🎉" />}
        </Section>
        <Section title="Para hoje" icon={CalendarClock} color="#f59e0b" count={d.dueToday.length}>
          {d.dueToday.length ? d.dueToday.map((t) => <TaskRow key={t.id} t={t} />) : <Empty text="Nada vencendo hoje" />}
        </Section>
        <Section title="Follow-ups programados" icon={PhoneCall} color="#14b8a6" count={d.followups.length}>
          {d.followups.length ? d.followups.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <button className="flex-1 text-left font-medium hover:underline" onClick={() => nav(`/processos/pedidos/${p.id}`)}>Pedido {p.number}</button>
              <span className="text-xs text-slate-500">{p.supplier_id_label}</span>
              <Chip tone={p.next_followup < d.today ? 'red' : 'blue'}>{fmtDate(p.next_followup)}</Chip>
              {own && <button className="btn-outline btn-sm" onClick={() => setFu(p)}>Registrar contato</button>}
            </div>
          )) : <Empty text="Nenhum follow-up para hoje" />}
        </Section>
        <Section title="Atividades programadas" icon={ListChecks} color="#64748b" count={d.planned.length}
          action={own && <button className="btn-ghost btn-sm" onClick={() => setPlanned(true)}><Plus size={14} /></button>}>
          {d.planned.length ? d.planned.map((p) => (
            <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={!!p.done} disabled={!own}
                onChange={async (e) => { try { await api.put(`/api/planned/${p.id}`, { done: e.target.checked }); reload(); } catch (er) { toast(er.message, 'error'); } }} />
              <span className="w-12 text-xs text-slate-400">{p.time || '—'}</span>
              <span className={`flex-1 ${p.done ? 'text-slate-400 line-through' : ''}`}><b className="font-medium">{p.kind}:</b> {p.description}</span>
              {p.date < d.today && <Chip tone="red">de {fmtDate(p.date)}</Chip>}
              {p.supplier_name && <span className="text-xs text-slate-400">{p.supplier_name}</span>}
            </label>
          )) : <Empty text="Nenhuma atividade programada" />}
        </Section>
        <Section title="Em andamento" icon={PlayCircle} color="#3b82f6" count={d.inProgress.length}>
          {d.inProgress.length ? d.inProgress.map((t) => <TaskRow key={t.id} t={t} />) : <Empty text="Nenhuma tarefa em andamento" />}
        </Section>
        <Section title="Aguardando terceiros / fornecedor / aprovação" icon={Hourglass} color="#a855f7" count={d.waiting.length}>
          {d.waiting.length ? d.waiting.map((t) => <TaskRow key={t.id} t={t} />) : <Empty text="Nada aguardando" />}
        </Section>
        <Section title="Alertas dos meus processos" icon={Bell} color="#ec4899" count={d.alerts.length}>
          {d.alerts.length ? d.alerts.map((a, i) => (
            <button key={i} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50" onClick={() => nav(`/processos/${a.module}/${a.id}`)}>
              <span className="w-28 shrink-0 text-xs text-slate-400">{a.module_label}</span><span className="flex-1 truncate">{a.title}</span><Flags flags={[a.flag]} />
            </button>
          )) : <Empty text="Nenhum alerta" />}
        </Section>
        <Section title="Próximos compromissos e vencimentos (7 dias)" icon={CalendarDays} color="#6366f1" count={d.upcoming.length + d.appointments.length}>
          {d.appointments.map((a) => (
            <div key={`a${a.id}`} className="flex items-center gap-2 px-3 py-2 text-sm"><Chip tone="amber">{fmtDate(a.start_at)} {a.start_at.slice(11, 16)}</Chip><span className="flex-1">{a.title}</span><span className="text-xs text-slate-400">{a.location}</span></div>
          ))}
          {d.upcoming.map((u, i) => (
            <button key={i} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50" onClick={() => nav(u.link)}>
              <Chip tone="blue">{fmtDate(u.date)}</Chip><span className="w-36 shrink-0 text-xs text-slate-400">{u.label}</span><span className="flex-1 truncate">{u.title}</span>
            </button>
          ))}
          {!d.upcoming.length && !d.appointments.length && <Empty text="Nada nos próximos 7 dias" />}
        </Section>
      </div>
      {planned && <PlannedForm onClose={() => setPlanned(false)} onSaved={() => { setPlanned(false); reload(); }} />}
      {fu && <FollowupForm mod={meta.modules.pedidos} row={fu} onClose={() => setFu(null)} onSaved={() => { setFu(null); bump(); }} />}
    </div>
  );
}
