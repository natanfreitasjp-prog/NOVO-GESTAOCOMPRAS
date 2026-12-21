import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { CAL_CATEGORIES, todayISO, addDaysISO, fmtDate } from '../lib/format';
import { PageHeader, Spinner, UserSelect, Modal, Field, ProjectSelect, Tabs, Empty } from '../components/ui';

const WEEK = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monday = (s) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };

function range(view, ref) {
  if (view === 'dia') return [ref, ref];
  if (view === 'semana') { const m = monday(ref); return [m, addDaysISO(m, 6)]; }
  const d = new Date(ref + 'T12:00:00');
  const first = iso(new Date(d.getFullYear(), d.getMonth(), 1, 12));
  const start = monday(first);
  return [start, addDaysISO(start, 41)];
}

export default function CalendarPage() {
  const { isCoord, toast, user } = useApp();
  const [view, setView] = useState('mes');
  const [ref, setRef] = useState(todayISO());
  const [uid, setUid] = useState(isCoord ? null : user.id);
  const [hidden, setHidden] = useState({});
  const [appt, setAppt] = useState(null);
  const [from, to] = range(view, ref);
  const { data, loading, reload } = useFetch(`/api/insights/calendar${qs({ from, to, user_id: uid })}`);
  const nav = useNavigate();
  const byDate = useMemo(() => {
    const m = {};
    for (const e of data || []) { if (hidden[e.category]) continue; (m[e.date] ||= []).push(e); }
    for (const k of Object.keys(m)) m[k].sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
    return m;
  }, [data, hidden]);
  const step = (n) => {
    const d = new Date(ref + 'T12:00:00');
    if (view === 'mes') d.setMonth(d.getMonth() + n); else d.setDate(d.getDate() + n * (view === 'semana' ? 7 : 1));
    setRef(iso(d));
  };
  const title = view === 'mes' ? new Date(ref + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    : view === 'semana' ? `${fmtDate(from)} a ${fmtDate(to)}` : new Date(ref + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  const curMonth = ref.slice(0, 7);
  const Ev = ({ e, compact }) => {
    const c = CAL_CATEGORIES[e.category];
    return (
      <button onClick={() => (e.appointment ? setAppt({ view: e }) : e.link && nav(e.link))} title={`${e.title}${e.owner ? ` — ${e.owner}` : ''}`}
        className={`flex w-full items-center gap-1 truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium hover:brightness-95 cursor-pointer ${e.done ? 'opacity-50 line-through' : ''}`}
        style={{ background: `${c.color}22`, color: c.color, borderLeft: `3px solid ${c.color}` }}>
        {e.late && !e.done && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />}
        {e.time && <span>{e.time}</span>}<span className="truncate">{e.title}</span>
        {!compact && e.owner && <span className="ml-auto shrink-0 opacity-70">{e.owner}</span>}
      </button>
    );
  };
  return (
    <div>
      <PageHeader title="Calendário e agenda operacional" icon={CalendarDays} subtitle="Prazos, entregas, follow-ups, locações, contratações, fretes, pendências fiscais e reuniões">
        {isCoord && <UserSelect value={uid} onChange={setUid} includeEmpty="Toda a equipe" className="w-52" />}
        <button className="btn-primary" onClick={() => setAppt({ new: { start_at: `${ref}T09:00`, title: '' } })}><Plus size={15} /> Compromisso</button>
      </PageHeader>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className="btn-outline btn-sm" onClick={() => step(-1)}><ChevronLeft size={16} /></button>
        <button className="btn-outline btn-sm" onClick={() => setRef(todayISO())}>Hoje</button>
        <button className="btn-outline btn-sm" onClick={() => step(1)}><ChevronRight size={16} /></button>
        <h2 className="ml-2 text-lg font-semibold capitalize">{title}</h2>
        <div className="ml-auto"><Tabs value={view} onChange={setView} tabs={[{ key: 'dia', label: 'Dia' }, { key: 'semana', label: 'Semana' }, { key: 'mes', label: 'Mês' }]} /></div>
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {Object.entries(CAL_CATEGORIES).map(([k, c]) => (
          <button key={k} onClick={() => setHidden({ ...hidden, [k]: !hidden[k] })} className={`chip border cursor-pointer ${hidden[k] ? 'opacity-40' : ''}`} style={{ borderColor: c.color, color: c.color }}>
            <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />{c.label}
          </button>
        ))}
      </div>
      {loading && !data ? <Spinner /> : view === 'mes' ? (
        <div className="card overflow-x-auto">
          <div className="grid min-w-[760px] grid-cols-7">
            {WEEK.map((w) => <div key={w} className="th border-b border-slate-200 text-center dark:border-slate-800">{w}</div>)}
            {Array.from({ length: 42 }, (_, i) => addDaysISO(from, i)).map((d) => {
              const evs = byDate[d] || [];
              return (
                <div key={d} className={`min-h-28 border-r border-b border-slate-100 p-1 dark:border-slate-800 ${d.slice(0, 7) !== curMonth ? 'bg-slate-50/60 dark:bg-slate-900/40' : ''}`}>
                  <button onClick={() => { setRef(d); setView('dia'); }} className={`mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs cursor-pointer ${d === todayISO() ? 'bg-brand-600 font-bold text-white' : d.slice(0, 7) !== curMonth ? 'text-slate-300' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>{Number(d.slice(8))}</button>
                  <div className="space-y-0.5">
                    {evs.slice(0, 4).map((e) => <Ev key={e.key} e={e} compact />)}
                    {evs.length > 4 && <button className="px-1 text-[11px] text-slate-500 hover:underline cursor-pointer" onClick={() => { setRef(d); setView('dia'); }}>+{evs.length - 4} mais</button>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : view === 'semana' ? (
        <div className="card overflow-x-auto"><div className="grid min-w-[900px] grid-cols-7">
          {Array.from({ length: 7 }, (_, i) => addDaysISO(from, i)).map((d, i) => (
            <div key={d} className="min-h-96 border-r border-slate-100 dark:border-slate-800">
              <div className={`border-b border-slate-200 p-2 text-center text-sm dark:border-slate-800 ${d === todayISO() ? 'bg-brand-50 font-bold text-brand-700 dark:bg-brand-500/10' : ''}`}>{WEEK[i]} {fmtDate(d).slice(0, 5)}</div>
              <div className="space-y-1 p-1">{(byDate[d] || []).map((e) => <Ev key={e.key} e={e} compact />)}</div>
            </div>
          ))}
        </div></div>
      ) : (
        <div className="card p-4">
          {!(byDate[ref] || []).length ? <Empty text="Nenhum compromisso ou vencimento neste dia" /> : (
            <div className="space-y-1.5">{byDate[ref].map((e) => <Ev key={e.key} e={e} />)}</div>
          )}
        </div>
      )}
      {appt?.new && (
        <Modal open onClose={() => setAppt(null)} title="Novo compromisso / reunião" size="sm" footer={<button className="btn-primary" disabled={!appt.new.title?.trim()} onClick={async () => {
          try { await api.post('/api/appointments', { ...appt.new, start_at: appt.new.start_at.replace('T', ' '), end_at: appt.new.end_at?.replace('T', ' ') }); toast('Compromisso criado'); setAppt(null); reload(); } catch (e) { toast(e.message, 'error'); }
        }}>Salvar</button>}>
          <div className="space-y-3">
            <Field label="Título"><input className="input" autoFocus value={appt.new.title} onChange={(e) => setAppt({ new: { ...appt.new, title: e.target.value } })} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Início"><input type="datetime-local" className="input" value={appt.new.start_at} onChange={(e) => setAppt({ new: { ...appt.new, start_at: e.target.value } })} /></Field>
              <Field label="Fim"><input type="datetime-local" className="input" value={appt.new.end_at || ''} onChange={(e) => setAppt({ new: { ...appt.new, end_at: e.target.value } })} /></Field>
            </div>
            <Field label="Local"><input className="input" value={appt.new.location || ''} onChange={(e) => setAppt({ new: { ...appt.new, location: e.target.value } })} /></Field>
            {isCoord && <Field label="Participante (agenda de)"><UserSelect value={appt.new.user_id} onChange={(v) => setAppt({ new: { ...appt.new, user_id: v } })} includeEmpty="Minha agenda" /></Field>}
            <Field label="Projeto"><ProjectSelect value={appt.new.project_id} onChange={(v) => setAppt({ new: { ...appt.new, project_id: v } })} /></Field>
            <Field label="Descrição"><textarea className="input" value={appt.new.description || ''} onChange={(e) => setAppt({ new: { ...appt.new, description: e.target.value } })} /></Field>
          </div>
        </Modal>
      )}
      {appt?.view && (
        <Modal open onClose={() => setAppt(null)} title={appt.view.title} size="sm" footer={<button className="btn-danger" onClick={async () => {
          try { await api.del(`/api/appointments/${appt.view.id}`); setAppt(null); reload(); } catch (e) { toast(e.message, 'error'); }
        }}><Trash2 size={15} /> Excluir</button>}>
          <p className="text-sm">{fmtDate(appt.view.date)} às {appt.view.time} {appt.view.location && `· ${appt.view.location}`}</p>
        </Modal>
      )}
    </div>
  );
}
