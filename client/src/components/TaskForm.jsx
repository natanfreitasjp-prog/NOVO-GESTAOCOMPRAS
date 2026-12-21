import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { Modal, Field, UserSelect, ProjectSelect, SupplierSelect, CategorySelect, PrioritySelect } from './ui';

export default function TaskForm({ defaults = {}, onClose, onSaved }) {
  const { user, isCoord, toast, bump, meta } = useApp();
  const [f, setF] = useState({ title: '', description: '', assignee_id: user.id, priority: 'media', status: 'a_fazer', recurrence: 'nenhuma', ...defaults });
  const [suggestion, setSuggestion] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));

  useEffect(() => {
    if (!f.due_date && !f.category_id) { setSuggestion(null); return; }
    api.get(`/api/tasks/suggest-priority?due_date=${f.due_date || ''}&category_id=${f.category_id || ''}`).then(setSuggestion).catch(() => {});
  }, [f.due_date, f.category_id]);

  const save = async (e) => {
    e?.preventDefault();
    setSaving(true);
    try {
      const t = await api.post('/api/tasks', f);
      toast(`Tarefa ${t.code} criada`);
      bump();
      onSaved?.(t);
    } catch (err) { toast(err.message, 'error'); } finally { setSaving(false); }
  };
  const prioLabel = (k) => meta?.priorities.find((p) => p.key === k)?.label;

  return (
    <Modal open onClose={onClose} title={defaults.parent_id ? 'Nova subtarefa' : 'Nova tarefa'} size="lg"
      footer={<><button className="btn-outline" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={saving || !f.title.trim()} onClick={save}>Criar tarefa</button></>}>
      <form onSubmit={save} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Título *" className="sm:col-span-2"><input autoFocus className="input" value={f.title} onChange={set('title')} placeholder="Ex.: Cotar vergalhões para a obra X" /></Field>
        <Field label="Descrição detalhada" className="sm:col-span-2"><textarea className="input min-h-20" value={f.description} onChange={set('description')} /></Field>
        <Field label="Responsável pela execução">
          <UserSelect value={f.assignee_id} onChange={set('assignee_id')} includeEmpty={false} disabled={!isCoord} />
          {!isCoord && <span className="text-[11px] text-slate-400">Colaboradores criam tarefas para si; o coordenador pode redistribuir.</span>}
        </Field>
        <Field label="Data prevista para conclusão"><input type="date" className="input" value={f.due_date || ''} onChange={set('due_date')} /></Field>
        <Field label="Prioridade">
          <PrioritySelect value={f.priority} onChange={set('priority')} />
          {suggestion && suggestion.priority !== f.priority && (
            <button type="button" className="mt-1 inline-flex items-center gap-1 text-[11px] text-brand-600 hover:underline cursor-pointer" onClick={() => set('priority')(suggestion.priority)}>
              <Sparkles size={12} /> Sugestão: {prioLabel(suggestion.priority)} ({suggestion.reason})
            </button>
          )}
        </Field>
        <Field label="Categoria da atividade"><CategorySelect value={f.category_id} onChange={set('category_id')} /></Field>
        <Field label="Projeto ou obra"><ProjectSelect value={f.project_id} onChange={set('project_id')} /></Field>
        <Field label="Fornecedor relacionado"><SupplierSelect value={f.supplier_id} onChange={set('supplier_id')} /></Field>
        <Field label="Nº do pedido de compra"><input className="input" value={f.purchase_order_ref || ''} onChange={set('purchase_order_ref')} /></Field>
        <Field label="Recorrência">
          <select className="input" value={f.recurrence} onChange={set('recurrence')}>
            <option value="nenhuma">Não se repete</option><option value="diaria">Diária</option><option value="semanal">Semanal</option>
            <option value="quinzenal">Quinzenal</option><option value="mensal">Mensal</option>
          </select>
        </Field>
        <Field label="Status inicial">
          <select className="input" value={f.status} onChange={set('status')}>
            {meta?.taskStatuses.filter((s) => !['concluido', 'cancelado'].includes(s.key)).map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </Field>
        <Field label="Complexidade">
          <select className="input" value={f.complexity || ''} onChange={(e) => set('complexity')(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Padrão da categoria</option><option value="1">Baixa</option><option value="2">Média</option><option value="3">Alta</option>
          </select>
        </Field>
        <Field label="Observações" className="sm:col-span-2"><textarea className="input" value={f.notes || ''} onChange={set('notes')} /></Field>
      </form>
    </Modal>
  );
}
