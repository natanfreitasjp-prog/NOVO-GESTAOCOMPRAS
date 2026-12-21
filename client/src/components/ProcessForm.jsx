import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { Modal, Field, UserSelect, ProjectSelect, SupplierSelect } from './ui';

function RefSelect({ modKey, value, onChange, filter }) {
  const [opts, setOpts] = useState([]);
  useEffect(() => { api.get(`/api/p/${modKey}/options`).then(setOpts).catch(() => {}); }, [modKey]);
  const list = filter ? opts.filter(filter) : opts;
  return (
    <select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      <option value="">Nenhum</option>
      {list.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
}

export function FieldInput({ f, mod, value, onChange, row }) {
  const { isCoord } = useApp();
  switch (f.type) {
    case 'textarea': return <textarea className="input min-h-20" value={value || ''} onChange={(e) => onChange(e.target.value)} />;
    case 'date': return <input type="date" className="input" value={value || ''} onChange={(e) => onChange(e.target.value || null)} />;
    case 'money': case 'number': return <input type="number" step={f.type === 'money' ? '0.01' : '1'} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)} />;
    case 'select': return <select className="input" value={value || ''} onChange={(e) => onChange(e.target.value || null)}><option value="">—</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>;
    case 'status': return <select className="input" value={value || ''} onChange={(e) => onChange(e.target.value)}>{mod.statuses.map((s) => <option key={s.label}>{s.label}</option>)}</select>;
    case 'user': return <UserSelect value={value} onChange={onChange} includeEmpty="Eu mesmo" disabled={!isCoord && f.name === mod.ownerField && !!row?.id} />;
    case 'project': return <ProjectSelect value={value} onChange={onChange} />;
    case 'supplier': return <SupplierSelect value={value} onChange={onChange} kind={mod.key === 'fretes' ? 'Transportadora' : undefined} />;
    case 'purchase_order': return <RefSelect modKey="pedidos" value={value} onChange={onChange} filter={mod.key === 'fiscal' && row?.supplier_id ? (o) => o.supplier_id === row.supplier_id || o.id === value : null} />;
    case 'freight': return <RefSelect modKey="fretes" value={value} onChange={onChange} />;
    default: return <input className="input" value={value || ''} onChange={(e) => onChange(e.target.value)} />;
  }
}

export default function ProcessForm({ mod, row, onClose, onSaved, defaults = {} }) {
  const { toast, bump } = useApp();
  const editing = !!row?.id;
  const [f, setF] = useState(row ? { ...row } : { [mod.statusField]: mod.statuses[0].label, ...defaults });
  const [reason, setReason] = useState('');
  const [routine, setRoutine] = useState({ on: true, days: 7 });
  const [saving, setSaving] = useState(false);
  const trackedChanged = editing && mod.fields.some((x) => (x.tracked || x.valueTracked) && String(f[x.name] ?? '') !== String(row[x.name] ?? '') && row[x.name]);

  const save = async () => {
    setSaving(true);
    try {
      const body = {};
      for (const x of mod.fields) if (!editing || String(f[x.name] ?? '') !== String(row[x.name] ?? '')) body[x.name] = f[x.name] ?? null;
      if (editing) body._reason = reason;
      if (!editing && mod.key === 'pedidos' && routine.on) { body.create_followup_routine = true; body.followup_interval_days = routine.days; }
      const saved = editing ? await api.put(`/api/p/${mod.key}/${row.id}`, body) : await api.post(`/api/p/${mod.key}`, body);
      toast(editing ? 'Registro atualizado' : `${mod.singular} cadastrado`);
      bump();
      onSaved?.(saved);
    } catch (e) { toast(e.message, 'error'); } finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={editing ? `Editar ${mod.singular.toLowerCase()}` : `Novo(a) ${mod.singular.toLowerCase()}`} size="lg"
      footer={<><button className="btn-outline" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={saving || (trackedChanged && !reason.trim())} onClick={save}>Salvar</button></>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {mod.fields.map((x) => (
          <Field key={x.name} label={`${x.label}${x.required ? ' *' : ''}`} className={x.type === 'textarea' ? 'sm:col-span-2' : ''}>
            <FieldInput f={x} mod={mod} row={f} value={f[x.name]} onChange={(v) => setF((s) => ({ ...s, [x.name]: v }))} />
          </Field>
        ))}
        {!editing && mod.key === 'pedidos' && (
          <div className="rounded-lg bg-teal-50 p-3 text-sm sm:col-span-2 dark:bg-teal-500/10">
            <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-teal-600" checked={routine.on} onChange={(e) => setRoutine({ ...routine, on: e.target.checked })} />
              Criar rotina automática de follow-up a cada
              <input type="number" min="1" className="input w-16 py-1" value={routine.days} onChange={(e) => setRoutine({ ...routine, days: Number(e.target.value) })} /> dias</label>
          </div>
        )}
        {trackedChanged && (
          <Field label="Motivo da alteração de prazo/previsão/valor *" className="sm:col-span-2">
            <textarea className="input border-amber-400" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Obrigatório: o histórico guarda a data anterior" />
          </Field>
        )}
      </div>
    </Modal>
  );
}
