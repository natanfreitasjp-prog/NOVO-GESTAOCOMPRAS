import { useEffect, useState } from 'react';
import { X, Clock, CalendarClock, AlertTriangle, CheckCircle2, Link2, Plus, Trash2, Send, ArrowRightLeft, Repeat, Timer } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { fmtDate, fmtDateTime, TRACKING_TONE } from '../lib/format';
import { Drawer, Spinner, Tabs, Field, Chip, Avatar, TaskStatusChip, PriorityChip, UserSelect, ProjectSelect, SupplierSelect, CategorySelect, PrioritySelect, Modal, Empty, useConfirm, ErrorBox } from './ui';
import { Attachments, AuditList, DateChanges } from './shared';
import TaskForm from './TaskForm';

function Metric({ icon: Icon, label, value, tone }) {
  return (
    <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
      <div className="flex items-center gap-1 text-[11px] text-slate-400"><Icon size={12} />{label}</div>
      <div className={`text-base font-semibold ${tone || ''}`}>{value}</div>
    </div>
  );
}

export default function TaskDrawer({ id, onClose, onOpen }) {
  const { user, isCoord, meta, toast, bump, users } = useApp();
  const [t, setT] = useState(null);
  const [err, setErr] = useState(null);
  const [tab, setTab] = useState('detalhes');
  const [edit, setEdit] = useState(null);
  const [comment, setComment] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [sub, setSub] = useState(false);
  const [confirm, confirmNode] = useConfirm();

  const load = () => api.get(`/api/tasks/${id}`).then((d) => { setT(d); setEdit(null); setErr(null); }).catch((e) => setErr(e.message));
  useEffect(() => { setT(null); setTab('detalhes'); load(); }, [id]); // eslint-disable-line

  if (err) return <Drawer open onClose={onClose}><div className="p-6"><ErrorBox error={err} /><button className="btn-outline mt-3" onClick={onClose}>Fechar</button></div></Drawer>;
  if (!t) return <Drawer open onClose={onClose}><Spinner /></Drawer>;

  const canEdit = isCoord || t.assignee_id === user.id || t.creator_id === user.id;
  const canChangeDue = isCoord || (t.creator_id === user.id && t.assignee_id === user.id);
  const save = async (patch) => {
    try { await api.put(`/api/tasks/${t.id}`, patch); toast('Tarefa atualizada'); bump(); await load(); return true; }
    catch (e) { toast(e.message, 'error'); return false; }
  };
  const e = edit || t;
  const setE = (k) => (v) => setEdit({ ...(edit || t), [k]: v?.target ? v.target.value : v });
  const saveEdit = () => {
    const keys = ['title', 'description', 'priority', 'category_id', 'project_id', 'supplier_id', 'purchase_order_ref', 'notes', 'progress', 'recurrence', 'complexity'];
    const patch = {}; for (const k of keys) if ((edit[k] ?? null) !== (t[k] ?? null)) patch[k] = edit[k];
    if (Object.keys(patch).length) save(patch); else setEdit(null);
  };
  const tone = TRACKING_TONE[t.tracking_status];

  return (
    <Drawer open onClose={onClose}>
      {confirmNode}
      <div className="sticky top-0 z-10 border-b border-slate-200 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="font-mono font-semibold text-brand-600">{t.code}</span>
              {t.parent && <button className="hover:underline" onClick={() => onOpen(t.parent.id)}>↳ subtarefa de {t.parent.code}</button>}
              {t.recurrence !== 'nenhuma' && <Chip tone="violet"><Repeat size={11} /> {t.recurrence}</Chip>}
              {t.metrics_excluded && <Chip tone="slate">Fora dos indicadores ({t.metrics_excluded})</Chip>}
            </div>
            <h2 className="mt-1 text-lg font-semibold">{t.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <TaskStatusChip status={t.status} /><PriorityChip priority={t.priority} /><Chip tone={tone}>{t.tracking_status}</Chip>
              {t.stale && <Chip tone="slate">Sem atualização recente</Chip>}
            </div>
          </div>
          <button className="btn-ghost" onClick={onClose}><X size={20} /></button>
        </div>
        {canEdit && (
          <div className="mt-3 flex flex-wrap gap-2">
            <select className="input w-auto py-1.5" value={t.status} onChange={(ev) => {
              const st = ev.target.value;
              if (st === 'cancelado') { setForm({ status: 'cancelado', reason: '' }); setModal('cancel'); return; }
              save({ status: st });
            }}>
              {meta.taskStatuses.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            {t.status !== 'concluido' && <button className="btn-outline btn-sm" onClick={() => save({ status: 'concluido' })}><CheckCircle2 size={15} className="text-emerald-500" /> Concluir</button>}
            {(isCoord || t.creator_id === user.id) && <button className="btn-outline btn-sm" onClick={() => { setForm({ assignee_id: t.assignee_id, reason: '' }); setModal('transfer'); }}><ArrowRightLeft size={15} /> Transferir</button>}
            <button className="btn-outline btn-sm" onClick={() => { setForm({ due: t.due_date || '', reason: '' }); setModal('due'); }}><CalendarClock size={15} /> {canChangeDue ? 'Alterar prazo' : 'Solicitar alteração de prazo'}</button>
            {isCoord && <button className="btn-ghost btn-sm text-red-500" onClick={() => confirm('Excluir definitivamente esta tarefa? Prefira "Cancelado" para manter o histórico.', async () => {
              try { await api.del(`/api/tasks/${t.id}`); toast('Tarefa excluída'); bump(); onClose(); } catch (er) { toast(er.message, 'error'); }
            })}><Trash2 size={15} /></button>}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 px-5 pt-4 sm:grid-cols-5">
        <Metric icon={Clock} label="Desde a abertura" value={`${t.elapsed_days} d`} />
        <Metric icon={CalendarClock} label="Dias restantes" value={t.days_remaining ?? '—'} tone={t.days_remaining !== null && t.days_remaining <= 1 ? 'text-amber-600' : ''} />
        <Metric icon={AlertTriangle} label="Dias de atraso" value={t.days_late} tone={t.days_late ? 'text-red-600' : ''} />
        <Metric icon={Timer} label="Tempo de execução" value={t.execution_days !== null ? `${t.execution_days} d` : '—'} />
        <Metric icon={CheckCircle2} label="Conclusão" value={`${t.percent}%`} />
      </div>
      <div className="px-5 pt-2"><div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-1.5 rounded-full bg-emerald-500" style={{ width: `${t.percent}%` }} /></div></div>

      <div className="px-5 pt-3">
        <Tabs value={tab} onChange={setTab} tabs={[
          { key: 'detalhes', label: 'Detalhes' }, { key: 'subtarefas', label: 'Subtarefas', count: t.subtasks.length },
          { key: 'comentarios', label: 'Comentários', count: t.comments.length }, { key: 'anexos', label: 'Anexos', count: t.attachments.length },
          { key: 'vinculos', label: 'Relacionadas', count: t.links.length }, { key: 'prazos', label: 'Prazos', count: t.date_changes.length },
          { key: 'historico', label: 'Histórico' },
        ]} />
      </div>

      <div className="p-5">
        {tab === 'detalhes' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Título" className="sm:col-span-2"><input className="input" disabled={!canEdit} value={e.title} onChange={setE('title')} /></Field>
            <Field label="Descrição" className="sm:col-span-2"><textarea className="input min-h-24" disabled={!canEdit} value={e.description || ''} onChange={setE('description')} /></Field>
            <Field label="Responsável"><div className="flex items-center gap-2 py-2 text-sm"><Avatar name={t.assignee_name} color={t.assignee_color} size={22} />{t.assignee_name}</div></Field>
            <Field label="Aberta por"><div className="py-2 text-sm">{t.creator_name} em {fmtDateTime(t.opened_at)}</div></Field>
            <Field label="Prazo"><div className="py-2 text-sm">{fmtDate(t.due_date)}{t.original_due_date && t.original_due_date !== t.due_date && <span className="ml-2 text-xs text-slate-400">(original: {fmtDate(t.original_due_date)})</span>}</div></Field>
            <Field label="Conclusão efetiva"><div className="py-2 text-sm">{fmtDateTime(t.completed_at)}</div></Field>
            <Field label="Prioridade"><PrioritySelect value={e.priority} onChange={setE('priority')} /></Field>
            <Field label="Categoria"><CategorySelect value={e.category_id} onChange={setE('category_id')} /></Field>
            <Field label="Projeto ou obra"><ProjectSelect value={e.project_id} onChange={setE('project_id')} /></Field>
            <Field label="Fornecedor"><SupplierSelect value={e.supplier_id} onChange={setE('supplier_id')} /></Field>
            <Field label="Nº do pedido de compra"><input className="input" disabled={!canEdit} value={e.purchase_order_ref || ''} onChange={setE('purchase_order_ref')} /></Field>
            <Field label={`Percentual de conclusão${t.subtasks_total ? ' (calculado pelas subtarefas)' : ''}`}>
              <input type="range" min="0" max="100" step="5" className="w-full accent-brand-600" disabled={!canEdit || t.subtasks_total > 0 || t.status === 'concluido'} value={e.progress || 0} onChange={(ev) => setE('progress')(Number(ev.target.value))} />
              <span className="text-xs text-slate-500">{t.subtasks_total ? t.percent : e.progress || 0}%</span>
            </Field>
            <Field label="Recorrência">
              <select className="input" disabled={!canEdit} value={e.recurrence} onChange={setE('recurrence')}>
                <option value="nenhuma">Não se repete</option><option value="diaria">Diária</option><option value="semanal">Semanal</option><option value="quinzenal">Quinzenal</option><option value="mensal">Mensal</option>
              </select>
            </Field>
            <Field label="Complexidade">
              <select className="input" disabled={!canEdit} value={e.complexity || ''} onChange={(ev) => setE('complexity')(ev.target.value ? Number(ev.target.value) : null)}>
                <option value="">Padrão da categoria</option><option value="1">Baixa</option><option value="2">Média</option><option value="3">Alta</option>
              </select>
            </Field>
            <Field label="Observações" className="sm:col-span-2"><textarea className="input" disabled={!canEdit} value={e.notes || ''} onChange={setE('notes')} /></Field>
            {t.cancel_reason && <div className="text-sm sm:col-span-2"><b>Motivo do cancelamento:</b> {t.cancel_reason}</div>}
            {isCoord && (
              <Field label="Indicadores de desempenho" className="sm:col-span-2">
                <select className="input" value={t.metrics_excluded || ''} onChange={(ev) => save({ metrics_excluded: ev.target.value || null })}>
                  <option value="">Considerar nos indicadores</option><option value="duplicada">Excluir: tarefa duplicada</option><option value="retirada">Excluir: retirada do usuário</option>
                </select>
              </Field>
            )}
            {edit && canEdit && (
              <div className="flex justify-end gap-2 sm:col-span-2">
                <button className="btn-outline" onClick={() => setEdit(null)}>Descartar</button>
                <button className="btn-primary" onClick={saveEdit}>Salvar alterações</button>
              </div>
            )}
            {t.deadline_requests.length > 0 && (
              <div className="sm:col-span-2">
                <div className="section-title mb-2">Solicitações de alteração de prazo</div>
                {t.deadline_requests.map((d) => (
                  <div key={d.id} className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 p-2 text-sm dark:border-slate-800">
                    <Chip tone={d.status === 'pendente' ? 'amber' : d.status === 'aprovada' ? 'green' : 'red'}>{d.status}</Chip>
                    <span>{d.requested_by_name}: {fmtDate(d.current_due)} → <b>{fmtDate(d.requested_due)}</b> — {d.reason}</span>
                    {d.status === 'pendente' && isCoord && (
                      <span className="ml-auto flex gap-1">
                        <button className="btn-primary btn-sm" onClick={async () => { await api.post(`/api/deadline-requests/${d.id}/decide`, { approve: true }); toast('Prazo aprovado'); bump(); load(); }}>Aprovar</button>
                        <button className="btn-outline btn-sm" onClick={async () => { await api.post(`/api/deadline-requests/${d.id}/decide`, { approve: false }); toast('Solicitação recusada'); bump(); load(); }}>Recusar</button>
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'subtarefas' && (
          <div>
            {canEdit && <button className="btn-outline btn-sm mb-3" onClick={() => setSub(true)}><Plus size={14} /> Nova subtarefa</button>}
            {!t.subtasks.length ? <Empty text="Nenhuma subtarefa" /> : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {t.subtasks.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 py-2">
                    <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={s.status === 'concluido'} disabled={!canEdit}
                      onChange={async (ev) => { try { await api.patch(`/api/tasks/${s.id}/move`, { status: ev.target.checked ? 'concluido' : 'em_andamento' }); bump(); load(); } catch (er) { toast(er.message, 'error'); } }} />
                    <button className="flex-1 text-left text-sm hover:underline" onClick={() => onOpen(s.id)}>
                      <span className="font-mono text-xs text-slate-400">{s.code}</span> <span className={s.status === 'concluido' ? 'line-through text-slate-400' : ''}>{s.title}</span>
                    </button>
                    <span className="text-xs text-slate-400">{s.assignee_name} · {fmtDate(s.due_date)}</span>
                  </li>
                ))}
              </ul>
            )}
            {sub && <TaskForm defaults={{ parent_id: t.id, project_id: t.project_id, assignee_id: t.assignee_id, category_id: t.category_id }} onClose={() => setSub(false)} onSaved={() => { setSub(false); load(); }} />}
          </div>
        )}

        {tab === 'comentarios' && (
          <div>
            <div className="space-y-3">
              {!t.comments.length && <Empty text="Nenhum comentário" />}
              {t.comments.map((c) => (
                <div key={c.id} className="flex gap-2">
                  <Avatar name={c.user_name} color={c.avatar_color} size={28} />
                  <div className="flex-1 rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/60">
                    <div className="text-xs text-slate-400"><b className="text-slate-600 dark:text-slate-300">{c.user_name}</b> · {fmtDateTime(c.created_at)}</div>
                    <div className="mt-0.5 text-sm whitespace-pre-wrap">{c.body}</div>
                  </div>
                </div>
              ))}
            </div>
            <form className="mt-4 flex gap-2" onSubmit={async (ev) => {
              ev.preventDefault(); if (!comment.trim()) return;
              try { await api.post(`/api/tasks/${t.id}/comments`, { body: comment }); setComment(''); load(); } catch (er) { toast(er.message, 'error'); }
            }}>
              <input className="input" placeholder="Escreva um comentário…" value={comment} onChange={(ev) => setComment(ev.target.value)} />
              <button className="btn-primary" disabled={!comment.trim()}><Send size={15} /></button>
            </form>
          </div>
        )}

        {tab === 'anexos' && <Attachments entity="task" id={t.id} items={t.attachments} onChange={load} canEdit={canEdit} />}

        {tab === 'vinculos' && (
          <div>
            {canEdit && (
              <form className="mb-3 flex gap-2" onSubmit={async (ev) => {
                ev.preventDefault();
                try { await api.post(`/api/tasks/${t.id}/links`, { related_id: form.link }); setForm({}); load(); } catch (er) { toast(er.message, 'error'); }
              }}>
                <input className="input" placeholder="Código ou ID da tarefa (ex.: TAR-00012)" value={form.link || ''} onChange={(ev) => setForm({ link: ev.target.value })} />
                <button className="btn-outline" disabled={!form.link}><Link2 size={15} /> Relacionar</button>
              </form>
            )}
            {!t.links.length ? <Empty text="Nenhuma tarefa relacionada" /> : t.links.map((l) => (
              <div key={l.id} className="flex items-center gap-2 border-b border-slate-100 py-2 text-sm dark:border-slate-800">
                <button className="flex-1 text-left hover:underline" onClick={() => onOpen(l.id)}><span className="font-mono text-xs text-slate-400">{l.code}</span> {l.title}</button>
                <TaskStatusChip status={l.status} />
                {canEdit && <button className="btn-ghost btn-sm" onClick={async () => { await api.del(`/api/tasks/${t.id}/links/${l.id}`); load(); }}><X size={14} /></button>}
              </div>
            ))}
          </div>
        )}

        {tab === 'prazos' && <DateChanges items={t.date_changes} labels={{ due_date: 'Prazo' }} />}
        {tab === 'historico' && <AuditList items={t.history} />}
      </div>

      {modal === 'due' && (
        <Modal open onClose={() => setModal(null)} title={canChangeDue ? 'Alterar prazo' : 'Solicitar alteração de prazo'} size="sm"
          footer={<button className="btn-primary" disabled={!form.due || !form.reason?.trim()} onClick={async () => {
            if (canChangeDue) { if (await save({ due_date: form.due, due_reason: form.reason })) setModal(null); }
            else {
              try { await api.post(`/api/tasks/${t.id}/deadline-request`, { requested_due: form.due, reason: form.reason }); toast('Solicitação enviada ao coordenador'); setModal(null); load(); }
              catch (er) { toast(er.message, 'error'); }
            }
          }}>{canChangeDue ? 'Salvar novo prazo' : 'Enviar solicitação'}</button>}>
          <div className="space-y-3">
            <p className="text-xs text-slate-500">Prazo atual: <b>{fmtDate(t.due_date)}</b>. O prazo original fica preservado no histórico.</p>
            <Field label="Novo prazo"><input type="date" className="input" value={form.due} onChange={(ev) => setForm({ ...form, due: ev.target.value })} /></Field>
            <Field label="Motivo *"><textarea className="input" value={form.reason} onChange={(ev) => setForm({ ...form, reason: ev.target.value })} /></Field>
          </div>
        </Modal>
      )}
      {modal === 'transfer' && (
        <Modal open onClose={() => setModal(null)} title="Transferir tarefa" size="sm"
          footer={<button className="btn-primary" disabled={!form.assignee_id || form.assignee_id === t.assignee_id} onClick={async () => {
            const patch = { assignee_id: form.assignee_id, transfer_reason: form.reason };
            if (isCoord && form.exclude) patch.metrics_excluded = 'retirada';
            if (await save(patch)) setModal(null);
          }}>Transferir</button>}>
          <div className="space-y-3">
            <Field label="Novo responsável"><UserSelect value={form.assignee_id} onChange={(v) => setForm({ ...form, assignee_id: v })} /></Field>
            <Field label="Motivo"><textarea className="input" value={form.reason} onChange={(ev) => setForm({ ...form, reason: ev.target.value })} /></Field>
            <p className="text-xs text-slate-400">A tarefa sai dos indicadores do responsável anterior, pois os indicadores consideram o responsável atual.</p>
          </div>
        </Modal>
      )}
      {modal === 'cancel' && (
        <Modal open onClose={() => setModal(null)} title="Cancelar tarefa" size="sm"
          footer={<button className="btn-danger" onClick={async () => { if (await save({ status: 'cancelado', cancel_reason: form.reason })) setModal(null); }}>Cancelar tarefa</button>}>
          <Field label="Motivo do cancelamento"><textarea className="input" value={form.reason} onChange={(ev) => setForm({ ...form, reason: ev.target.value })} /></Field>
          <p className="mt-2 text-xs text-slate-400">Tarefas canceladas não prejudicam os indicadores do colaborador.</p>
        </Modal>
      )}
    </Drawer>
  );
}
