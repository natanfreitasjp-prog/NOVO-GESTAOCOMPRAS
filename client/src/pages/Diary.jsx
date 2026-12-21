import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { BookOpen, Moon, Plus, Trash2, CheckCircle2, Save, History } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { fmtDate, fmtDateTime, todayISO, addDaysISO } from '../lib/format';
import { PageHeader, Spinner, Empty, Chip, UserSelect, Modal, Field, Tabs, Avatar } from '../components/ui';
import TaskRow from '../components/TaskRow';
import { PlannedForm } from './DayCenter';

const FIELDS = [
  ['realizado', 'O que foi realizado durante o dia'], ['concluidas', 'Atividades concluídas'], ['pendentes', 'Atividades que ficaram pendentes'],
  ['motivo_nao_conclusao', 'Motivo da não conclusão'], ['problemas', 'Problemas encontrados'], ['proximas_providencias', 'Próximas providências'],
  ['observacoes', 'Observações importantes'],
];

function Summary({ s }) {
  const nav = useNavigate();
  if (!s) return null;
  return (
    <div className="space-y-4 text-sm">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg bg-emerald-50 p-3 dark:bg-emerald-500/10"><div className="text-2xl font-bold text-emerald-600">{s.concluidas.length}</div><div className="text-xs">tarefas concluídas</div></div>
        <div className="rounded-lg bg-blue-50 p-3 dark:bg-blue-500/10"><div className="text-2xl font-bold text-blue-600">{s.registros.length}</div><div className="text-xs">follow-ups/registros</div></div>
        <div className="rounded-lg bg-amber-50 p-3 dark:bg-amber-500/10"><div className="text-2xl font-bold text-amber-600">{s.pendencias.length}</div><div className="text-xs">pendências abertas</div></div>
        <div className="rounded-lg bg-red-50 p-3 dark:bg-red-500/10"><div className="text-2xl font-bold text-red-600">{s.atrasadas}</div><div className="text-xs">atrasadas</div></div>
      </div>
      {s.concluidas.length > 0 && <div><div className="section-title mb-1">Concluídas</div><ul className="list-inside list-disc">{s.concluidas.map((t) => <li key={t.id}>{t.code} — {t.title}</li>)}</ul></div>}
      {s.registros.length > 0 && <div><div className="section-title mb-1">Registros em processos</div><ul className="list-inside list-disc">{s.registros.map((e, i) => <li key={i}><button className="hover:underline" onClick={() => nav(`/processos/${e.module}/${e.entity_id}`)}>{e.module_label} {e.title}</button>: {e.info}</li>)}</ul></div>}
      {s.programadas_realizadas.length > 0 && <div><div className="section-title mb-1">Atividades programadas realizadas</div><ul className="list-inside list-disc">{s.programadas_realizadas.map((p, i) => <li key={i}>{p.kind}: {p.description}</li>)}</ul></div>}
      {s.programadas_nao_realizadas.length > 0 && <div><div className="section-title mb-1">Programadas não realizadas</div><ul className="list-inside list-disc text-amber-700 dark:text-amber-400">{s.programadas_nao_realizadas.map((p, i) => <li key={i}>{p.kind}: {p.description}</li>)}</ul></div>}
      <div>
        <div className="section-title mb-1">Programação para {fmtDate(s.next_day)}</div>
        {!s.proximo_dia.programadas.length && !s.proximo_dia.followups.length && !s.proximo_dia.vencimentos.length ? <p className="text-slate-400">Nada programado ainda.</p> : (
          <ul className="list-inside list-disc">
            {s.proximo_dia.programadas.map((p, i) => <li key={`p${i}`}>{p.time ? `${p.time} · ` : ''}{p.kind}: {p.description}</li>)}
            {s.proximo_dia.followups.map((p) => <li key={`f${p.id}`}>Follow-up do pedido {p.number}</li>)}
            {s.proximo_dia.vencimentos.map((t) => <li key={`v${t.id}`}>Vence: {t.code} — {t.title}</li>)}
          </ul>
        )}
      </div>
      {s.pendencias.length > 0 && <div><div className="section-title mb-1">Pendências em aberto</div><ul className="list-inside list-disc text-slate-600 dark:text-slate-300">{s.pendencias.slice(0, 20).map((t) => <li key={t.id}>{t.code} — {t.title} <span className="text-xs text-slate-400">({t.tracking})</span></li>)}</ul></div>}
    </div>
  );
}

export default function Diary() {
  const { user, isCoord, toast, bump } = useApp();
  const [sp, setSp] = useSearchParams();
  const [date, setDate] = useState(sp.get('date') || todayISO());
  const [uid, setUid] = useState(null);
  const [tab, setTab] = useState('dia');
  const { data, loading, reload } = useFetch(`/api/diary${qs({ date, user_id: uid })}`);
  const [form, setForm] = useState({});
  const [dirty, setDirty] = useState(false);
  const [planned, setPlanned] = useState(false);
  const [closeModal, setCloseModal] = useState(false);
  const [carry, setCarry] = useState(true);
  const [summary, setSummary] = useState(null);
  const own = !uid || uid === user.id;
  const [tl, setTl] = useState({ from: addDaysISO(todayISO(), -30), to: todayISO(), all: isCoord && !uid ? '1' : '' });
  const timeline = useFetch(tab === 'timeline' ? `/api/diary/timeline${qs({ ...tl, user_id: uid })}` : null, [tab]);

  useEffect(() => { if (data) { setForm(data.entry || {}); setDirty(false); } }, [data]);
  useEffect(() => { if (sp.get('encerrar') && data && own) { setCloseModal(true); setSp({}, { replace: true }); } }, [sp, data]); // eslint-disable-line

  const save = async () => {
    try { await api.put('/api/diary', { ...form, date }); toast('Diário salvo'); setDirty(false); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const closeDay = async () => {
    try {
      if (dirty) await api.put('/api/diary', { ...form, date });
      const s = await api.post('/api/diary/close', { date, carry_over: carry });
      setSummary(s); setCloseModal(false); toast('Dia encerrado'); bump(); reload();
    } catch (e) { toast(e.message, 'error'); }
  };
  if (loading && !data) return <Spinner />;
  const d = data;
  const closed = d.entry?.closed_at;
  return (
    <div>
      <PageHeader title="Diário de bordo" icon={BookOpen} subtitle={own ? 'Organize sua rotina e registre o andamento das atividades' : `Diário de ${d.user.name}`}>
        {isCoord && <UserSelect value={uid} onChange={setUid} includeEmpty="Meu diário" className="w-56" />}
        <input type="date" className="input w-auto" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} />
        {own && date === todayISO() && <button className="btn-primary" onClick={() => setCloseModal(true)}><Moon size={15} /> {closed ? 'Atualizar encerramento' : 'Encerrar meu dia'}</button>}
      </PageHeader>
      <div className="mb-4"><Tabs value={tab} onChange={setTab} tabs={[{ key: 'dia', label: `Dia ${fmtDate(date)}` }, { key: 'timeline', label: 'Linha do tempo' }]} /></div>

      {tab === 'dia' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="card">
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800"><span className="rounded bg-amber-100 px-1.5 text-xs font-bold text-amber-700">A</span><span className="section-title">Tarefas pendentes</span><Chip tone="slate">{d.pending.length}</Chip></div>
            <div className="max-h-[560px] overflow-y-auto p-1">{d.pending.length ? d.pending.map((t) => <TaskRow key={t.id} t={t} />) : <Empty text="Nenhuma pendência" />}</div>
          </div>
          <div className="card">
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800"><span className="rounded bg-blue-100 px-1.5 text-xs font-bold text-blue-700">B</span><span className="section-title">Atividades a executar</span>
              {own && <button className="btn-ghost btn-sm ml-auto" onClick={() => setPlanned(true)}><Plus size={14} /> Programar</button>}</div>
            <div className="max-h-[560px] overflow-y-auto p-1">
              {!d.planned.length && <Empty text="Nenhuma atividade programada a partir desta data" />}
              {d.planned.map((p) => (
                <div key={p.id} className="group flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={!!p.done} disabled={!own}
                    onChange={async (e) => { await api.put(`/api/planned/${p.id}`, { done: e.target.checked }); reload(); }} />
                  <div className="min-w-0 flex-1">
                    <div className={p.done ? 'text-slate-400 line-through' : ''}><b className="font-medium">{p.kind}</b> — {p.description}</div>
                    <div className="text-xs text-slate-400">{fmtDate(p.date)} {p.time || ''} {p.supplier_name ? `· ${p.supplier_name}` : ''}</div>
                  </div>
                  {own && <button className="btn-ghost btn-sm opacity-0 group-hover:opacity-100" onClick={async () => { await api.del(`/api/planned/${p.id}`); reload(); }}><Trash2 size={14} /></button>}
                </div>
              ))}
            </div>
          </div>
          <div className="card">
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800"><span className="rounded bg-emerald-100 px-1.5 text-xs font-bold text-emerald-700">C</span><span className="section-title">Registro diário</span>
              {closed && <Chip tone="green"><CheckCircle2 size={12} /> Encerrado {fmtDateTime(closed).slice(11)}</Chip>}</div>
            <div className="space-y-3 p-4">
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800/50">
                Registrado automaticamente no dia: <b>{d.activity.completed.length}</b> tarefa(s) concluída(s), <b>{d.activity.events.length}</b> follow-up(s)/registro(s), <b>{d.activity.changes}</b> atualização(ões).
              </div>
              {FIELDS.map(([k, l]) => (
                <Field key={k} label={l}>
                  <textarea className="input min-h-16" disabled={!own} value={form[k] || ''} onChange={(e) => { setForm({ ...form, [k]: e.target.value }); setDirty(true); }} />
                </Field>
              ))}
              {own && <button className="btn-primary w-full" disabled={!dirty} onClick={save}><Save size={15} /> Salvar registro</button>}
            </div>
          </div>
          {d.summary && (
            <div className="card p-4 xl:col-span-3">
              <div className="section-title mb-3">Resumo do encerramento do dia</div>
              <Summary s={d.summary} />
            </div>
          )}
        </div>
      )}

      {tab === 'timeline' && (
        <div>
          <div className="mb-3 flex flex-wrap gap-2">
            <input type="date" className="input w-auto" value={tl.from} onChange={(e) => setTl({ ...tl, from: e.target.value })} />
            <input type="date" className="input w-auto" value={tl.to} onChange={(e) => setTl({ ...tl, to: e.target.value })} />
            {isCoord && !uid && <select className="input w-auto" value={tl.all} onChange={(e) => setTl({ ...tl, all: e.target.value })}><option value="1">Todos os colaboradores</option><option value="">Somente eu</option></select>}
          </div>
          {timeline.loading && !timeline.data ? <Spinner /> : !timeline.data?.length ? <Empty text="Nenhum registro no período" icon={History} /> : (
            <ol className="relative ml-3 border-l-2 border-slate-200 dark:border-slate-700">
              {timeline.data.map((e) => (
                <li key={e.id} className="mb-5 ml-5">
                  <span className="absolute -left-[9px] mt-2 h-4 w-4 rounded-full border-2 border-white bg-brand-500 dark:border-slate-950" />
                  <div className="card p-4">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <button className="font-semibold hover:underline" onClick={() => { setDate(e.date); setUid(e.user_id === user.id ? null : e.user_id); setTab('dia'); }}>{fmtDate(e.date)}</button>
                      <span className="flex items-center gap-1.5 text-sm text-slate-500"><Avatar name={e.user_name} color={e.avatar_color} size={20} />{e.user_name}</span>
                      {e.closed_at ? <Chip tone="green">Dia encerrado</Chip> : <Chip tone="slate">Não encerrado</Chip>}
                      {e.summary && <Chip tone="blue">{e.summary.concluidas.length} concluída(s) · {e.summary.registros.length} registro(s)</Chip>}
                    </div>
                    <div className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm md:grid-cols-2">
                      {FIELDS.filter(([k]) => e[k]).map(([k, l]) => <div key={k}><span className="text-xs text-slate-400">{l}</span><div className="whitespace-pre-wrap">{e[k]}</div></div>)}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {planned && <PlannedForm defaults={{ date: date < todayISO() ? todayISO() : date }} onClose={() => setPlanned(false)} onSaved={() => { setPlanned(false); reload(); }} />}
      {closeModal && (
        <Modal open onClose={() => setCloseModal(false)} title="Encerrar meu dia" size="sm" footer={<button className="btn-primary" onClick={closeDay}><Moon size={15} /> Encerrar e gerar resumo</button>}>
          <p className="text-sm">O sistema vai consolidar as tarefas concluídas, os follow-ups registrados, as pendências e a programação do próximo dia útil.</p>
          <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={carry} onChange={(e) => setCarry(e.target.checked)} /> Transferir atividades programadas não realizadas para o próximo dia útil</label>
        </Modal>
      )}
      {summary && <Modal open onClose={() => setSummary(null)} title={`Resumo do dia ${fmtDate(summary.date)}`} size="lg"><Summary s={summary} /></Modal>}
    </div>
  );
}
