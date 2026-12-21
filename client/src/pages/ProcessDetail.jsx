import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Icons } from '../lib/icons';
import { api } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { fmtDate, fmtMoney, fmtDateTime, todayISO, addDaysISO } from '../lib/format';
import { Spinner, ErrorBox, Tabs, Flags, ProcessStatusChip, Modal, Field, Empty, Chip, useConfirm, SupplierSelect } from '../components/ui';
import { Attachments, AuditList, DateChanges } from '../components/shared';
import ProcessForm from '../components/ProcessForm';

export function FollowupForm({ mod, row, kind, onClose, onSaved }) {
  const { toast } = useApp();
  const def = mod.events.find((e) => e.kind === kind) || mod.events[0];
  const [f, setF] = useState({ kind: def.kind, event_date: todayISO(), info: '', next_date: mod.key === 'pedidos' ? addDaysISO(todayISO(), row.followup_interval_days || 7) : '' });
  const cur = mod.events.find((e) => e.kind === f.kind);
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  return (
    <Modal open onClose={onClose} title={`${cur.label} — ${row.number || row.equipment || row.service || ''}`}
      footer={<button className="btn-primary" disabled={!f.info.trim()} onClick={async () => {
        try { await api.post(`/api/p/${mod.key}/${row.id}/events`, f); toast(`${cur.label} registrado`); onSaved(); } catch (e) { toast(e.message, 'error'); }
      }}>Registrar</button>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {mod.events.length > 1 && <Field label="Tipo de registro" className="sm:col-span-2"><select className="input" value={f.kind} onChange={set('kind')}>{mod.events.map((e) => <option key={e.kind} value={e.kind}>{e.label}</option>)}</select></Field>}
        <Field label="Data do contato/registro"><input type="date" className="input" value={f.event_date} onChange={set('event_date')} /></Field>
        <Field label={mod.key === 'fretes' ? 'Transportadora contatada' : 'Fornecedor contatado'}><SupplierSelect value={f.supplier_id ?? row.supplier_id ?? row.carrier_id} onChange={set('supplier_id')} /></Field>
        <Field label="Pessoa de contato"><input className="input" value={f.contact_name || ''} onChange={set('contact_name')} /></Field>
        {cur.forecastField && <Field label={`Nova previsão (${mod.fields.find((x) => x.name === cur.forecastField)?.label.toLowerCase()})`}><input type="date" className="input" value={f.new_forecast || ''} onChange={set('new_forecast')} /></Field>}
        {mod.key === 'pedidos' && <Field label="Próxima data de acompanhamento"><input type="date" className="input" value={f.next_date || ''} onChange={set('next_date')} /></Field>}
        {cur.hasValue && <Field label="Valor medido"><input type="number" step="0.01" className="input" value={f.value || ''} onChange={set('value')} /></Field>}
        <Field label="Informação recebida *" className="sm:col-span-2"><textarea className="input min-h-20" autoFocus value={f.info} onChange={set('info')} /></Field>
        <Field label="Observações" className="sm:col-span-2"><textarea className="input" value={f.notes || ''} onChange={set('notes')} /></Field>
        {cur.forecastField && <p className="text-xs text-slate-400 sm:col-span-2">Se informada, a nova previsão substitui a atual e a anterior fica registrada no histórico de previsões.</p>}
      </div>
    </Modal>
  );
}

function Value({ f, row, mod }) {
  const v = row[f.name];
  if (f.type === 'status') return <ProcessStatusChip mod={mod} value={v} />;
  if (f.type === 'date') return fmtDate(v);
  if (f.type === 'money') return fmtMoney(v);
  if (f.type === 'purchase_order' && v) return <Link className="text-brand-600 hover:underline" to={`/processos/pedidos/${v}`}>{row[`${f.name}_label`]}</Link>;
  if (f.type === 'freight' && v) return <Link className="text-brand-600 hover:underline" to={`/processos/fretes/${v}`}>{row[`${f.name}_label`]}</Link>;
  if (f.type === 'project' && v) return <Link className="text-brand-600 hover:underline" to={`/projetos/${v}`}>{row[`${f.name}_label`]}</Link>;
  if (['user', 'supplier'].includes(f.type)) return row[`${f.name}_label`] || '—';
  return <span className="whitespace-pre-wrap">{v ?? '—'}</span>;
}

export default function ProcessDetail() {
  const { mod: key, id } = useParams();
  const { meta, user, isCoord, toast, bump } = useApp();
  const mod = meta.modules[key];
  const { data: row, error, loading, reload } = useFetch(`/api/p/${key}/${id}`, [key, id]);
  const [tab, setTab] = useState('dados');
  const [edit, setEdit] = useState(false);
  const [ev, setEv] = useState(null);
  const [confirm, confirmNode] = useConfirm();
  const nav = useNavigate();
  if (error) return <ErrorBox error={error} />;
  if (loading && !row) return <Spinner />;
  const canEdit = isCoord || row[mod.ownerField] === user.id || row.created_by === user.id;
  const Icon = Icons[mod.icon] || Icons.Folder;
  const title = mod.titleFrom ? mod.titleFrom.map((k) => row[k]).join(' ') : `${mod.titlePrefix || ''}${row[mod.titleField]}`;
  const quickStatus = async (st) => {
    try { await api.put(`/api/p/${key}/${row.id}`, { [mod.statusField]: st }); toast('Status atualizado'); bump(); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const evLabel = mod.events[0].label;
  const labels = Object.fromEntries(mod.fields.map((f) => [f.name, f.label]));
  return (
    <div>
      {confirmNode}
      <button className="btn-ghost btn-sm mb-2" onClick={() => nav(`/processos/${key}`)}><Icons.ArrowLeft size={15} /> {mod.label}</button>
      <div className="card mb-4 p-5">
        <div className="flex flex-wrap items-start gap-4">
          <div className="rounded-xl bg-brand-50 p-2.5 text-brand-600 dark:bg-brand-500/10"><Icon size={24} /></div>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-slate-400">{mod.singular}</div>
            <h1 className="text-xl font-bold">{title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <ProcessStatusChip mod={mod} value={row[mod.statusField]} /><Flags flags={row.flags} />
              <span className="text-xs text-slate-400">Última atualização: {fmtDateTime(row.last_update)}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {canEdit && <button className="btn-primary" onClick={() => setEv(mod.events[0].kind)}><Icons.MessageSquarePlus size={15} /> {mod.key === 'pedidos' ? 'Registrar follow-up' : `Registrar ${evLabel.toLowerCase()}`}</button>}
            <a className="btn-outline" href={`/api/p/${key}/${row.id}/pdf`} title="Baixar ficha em PDF"><Icons.FileDown size={15} className="text-red-600" /> PDF</a>
            {canEdit && <button className="btn-outline" onClick={() => setEdit(true)}><Icons.Pencil size={15} /> Editar</button>}
            {isCoord && <button className="btn-ghost text-red-500" title="Excluir" onClick={() => confirm('Excluir definitivamente este registro? Esta ação fica registrada na auditoria.', async () => {
              try { await api.del(`/api/p/${key}/${row.id}`); toast('Registro excluído'); bump(); nav(`/processos/${key}`); } catch (e) { toast(e.message, 'error'); }
            })}><Icons.Trash2 size={15} /></button>}
          </div>
        </div>
        {canEdit && (
          <div className="mt-4 overflow-x-auto">
            <div className="flex min-w-max gap-1">
              {mod.statuses.map((s, i) => {
                const idx = mod.statuses.findIndex((x) => x.label === row[mod.statusField]);
                const done = i <= idx && !s.closed;
                const cur = i === idx;
                return (
                  <button key={s.label} onClick={() => !cur && quickStatus(s.label)} title={`Mover para "${s.label}"`}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${cur ? 'text-white shadow' : done ? 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200' : 'bg-slate-100 text-slate-400 hover:bg-slate-200 dark:bg-slate-800'}`}
                    style={cur ? { background: s.color } : undefined}>{s.label}</button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'dados', label: 'Dados' },
        { key: 'eventos', label: mod.key === 'pedidos' ? 'Follow-ups' : mod.events.map((e) => e.label).join(' / '), count: row.events.length },
        { key: 'prazos', label: 'Histórico de previsões', count: row.date_changes.length + row.value_history.length },
        { key: 'anexos', label: 'Anexos', count: row.attachments.length },
        ...(Object.keys(row.related).length ? [{ key: 'vinculos', label: 'Vínculos' }] : []),
        { key: 'historico', label: 'Auditoria' },
      ]} />
      <div className="card mt-4 p-5">
        {tab === 'dados' && (
          <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {mod.fields.map((f) => (
              <div key={f.name} className={f.type === 'textarea' ? 'sm:col-span-2 lg:col-span-3' : ''}>
                <dt className="text-xs text-slate-400">{f.label}</dt>
                <dd className="text-sm font-medium"><Value f={f} row={row} mod={mod} />
                  {f.tracked && row[`original_${f.name}`] && row[`original_${f.name}`] !== row[f.name] && <span className="ml-2 text-xs font-normal text-slate-400">(original: {fmtDate(row[`original_${f.name}`])})</span>}
                </dd>
              </div>
            ))}
            {mod.key === 'pedidos' && <div><dt className="text-xs text-slate-400">Rotina de follow-up</dt><dd className="text-sm font-medium">{row.followup_interval_days ? `A cada ${row.followup_interval_days} dias` : 'Não configurada'}</dd></div>}
          </dl>
        )}
        {tab === 'eventos' && (
          <div>
            <div className="mb-3 flex flex-wrap gap-2">{canEdit && mod.events.map((e) => <button key={e.kind} className="btn-outline btn-sm" onClick={() => setEv(e.kind)}><Icons.Plus size={14} /> {e.label}</button>)}</div>
            {!row.events.length ? <Empty text="Nenhum registro ainda" /> : (
              <ol className="relative ml-2 border-l border-slate-200 dark:border-slate-700">
                {row.events.map((e) => (
                  <li key={e.id} className="mb-4 ml-4">
                    <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-teal-500" />
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <Chip tone={e.kind === 'ocorrencia' ? 'red' : 'blue'}>{mod.events.find((x) => x.kind === e.kind)?.label || e.kind}</Chip>
                      <b className="text-slate-600 dark:text-slate-300">{fmtDate(e.event_date)}</b> · {e.user_name} {e.supplier_name && `· ${e.supplier_name}`} {e.contact_name && `(${e.contact_name})`}
                    </div>
                    <div className="mt-1 text-sm whitespace-pre-wrap">{e.info}</div>
                    <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500">
                      {e.new_forecast && <span>Nova previsão: <b>{fmtDate(e.new_forecast)}</b></span>}
                      {e.next_date && <span>Próximo acompanhamento: <b>{fmtDate(e.next_date)}</b></span>}
                      {e.value && <span>Valor: <b>{fmtMoney(e.value)}</b></span>}
                      {e.notes && <span>Obs.: {e.notes}</span>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
        {tab === 'prazos' && (
          <div className="space-y-6">
            <DateChanges items={row.date_changes} labels={labels} />
            {row.value_history.length > 0 && (
              <div>
                <div className="section-title mb-2">Histórico de valores</div>
                <table className="w-full text-sm"><thead><tr><th className="th">Data</th><th className="th">De</th><th className="th">Para</th><th className="th">Motivo</th><th className="th">Usuário</th></tr></thead>
                  <tbody>{row.value_history.map((v) => <tr key={v.id}><td className="td">{fmtDateTime(v.created_at)}</td><td className="td">{fmtMoney(v.old_value)}</td><td className="td font-medium">{fmtMoney(v.new_value)}</td><td className="td">{v.reason || '—'}</td><td className="td">{v.user_name}</td></tr>)}</tbody></table>
              </div>
            )}
          </div>
        )}
        {tab === 'anexos' && <Attachments entity={mod.entity} id={row.id} items={row.attachments} onChange={reload} canEdit={canEdit} />}
        {tab === 'vinculos' && (
          <div className="space-y-4 text-sm">
            {row.related.fiscal && <div><div className="section-title mb-1">Documentos fiscais</div>{row.related.fiscal.length ? row.related.fiscal.map((d) => <div key={d.id}><Link className="text-brand-600 hover:underline" to={`/processos/fiscal/${d.id}`}>{d.doc_type} {d.number}</Link> — {d.status} — {fmtMoney(d.value)}</div>) : <p className="text-slate-400">Nenhum documento vinculado</p>}</div>}
            {row.related.fretes && <div><div className="section-title mb-1">Fretes</div>{row.related.fretes.length ? row.related.fretes.map((d) => <div key={d.id}><Link className="text-brand-600 hover:underline" to={`/processos/fretes/${d.id}`}>Frete {d.number}</Link> — {d.status} — entrega {fmtDate(d.expected_delivery)}</div>) : <p className="text-slate-400">Nenhum frete vinculado</p>}</div>}
            {row.related.tasks && <div><div className="section-title mb-1">Tarefas com este nº de pedido</div>{row.related.tasks.length ? row.related.tasks.map((d) => <div key={d.id}><Link className="text-brand-600 hover:underline" to={`/tarefas/${d.id}`}>{d.code}</Link> — {d.title}</div>) : <p className="text-slate-400">Nenhuma tarefa</p>}</div>}
          </div>
        )}
        {tab === 'historico' && <AuditList items={row.history} />}
      </div>
      {edit && <ProcessForm mod={mod} row={row} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); reload(); }} />}
      {ev && <FollowupForm mod={mod} row={row} kind={ev} onClose={() => setEv(null)} onSaved={() => { setEv(null); bump(); reload(); }} />}
    </div>
  );
}
