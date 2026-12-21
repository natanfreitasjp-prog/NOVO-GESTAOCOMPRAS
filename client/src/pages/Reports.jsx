import { useState } from 'react';
import { FileBarChart, FileSpreadsheet, FileDown, Play } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { fmtDate, fmtMoney } from '../lib/format';
import { PageHeader, Spinner, DataTable, UserSelect, ProjectSelect, CategorySelect, PrioritySelect, Field, ErrorBox, Empty } from '../components/ui';

export default function Reports() {
  const { isCoord } = useApp();
  const { data: list } = useFetch('/api/reports');
  const [key, setKey] = useState('produtividade_equipe');
  const [f, setF] = useState({ period: 'mes' });
  const [rep, setRep] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!isCoord) return <Empty text="Relatórios gerenciais disponíveis para coordenadores" />;
  if (!list) return <Spinner />;
  const set = (k) => (v) => setF({ ...f, [k]: v?.target ? v.target.value : v });
  const params = { ...f, ...(f.period !== 'personalizado' ? { from: undefined, to: undefined } : { period: undefined }) };
  const run = async () => {
    setBusy(true); setErr(null);
    try { setRep(await api.get(`/api/reports/${key}${qs(params)}`)); } catch (e) { setErr(e.message); setRep(null); } finally { setBusy(false); }
  };
  const columns = rep?.columns.map((c) => ({ key: c.key, label: c.label, render: (r) => (c.type === 'date' ? fmtDate(r[c.key]) : c.type === 'money' ? fmtMoney(r[c.key]) : r[c.key] ?? '—') })) || [];
  return (
    <div>
      <PageHeader title="Relatórios gerenciais" icon={FileBarChart} subtitle="Gere, visualize e exporte em Excel ou PDF" />
      <div className="card mb-4 grid grid-cols-1 gap-3 p-4 md:grid-cols-3 xl:grid-cols-6">
        <Field label="Relatório" className="md:col-span-3 xl:col-span-2">
          <select className="input" value={key} onChange={(e) => { setKey(e.target.value); setRep(null); }}>{Object.entries(list).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}</select>
        </Field>
        <Field label="Período"><select className="input" value={f.period} onChange={set('period')}>
          <option value="dia">Hoje</option><option value="semana">Esta semana</option><option value="mes">Este mês</option><option value="trimestre">Este trimestre</option><option value="ano">Este ano</option><option value="personalizado">Personalizado</option></select></Field>
        {f.period === 'personalizado' && <><Field label="De"><input type="date" className="input" value={f.from || ''} onChange={set('from')} /></Field><Field label="Até"><input type="date" className="input" value={f.to || ''} onChange={set('to')} /></Field></>}
        <Field label={`Colaborador${list[key]?.needsUser ? ' *' : ''}`}><UserSelect value={f.user_id} onChange={set('user_id')} includeEmpty="Todos" activeOnly={false} /></Field>
        <Field label="Projeto"><ProjectSelect value={f.project_id} onChange={set('project_id')} includeEmpty="Todos" /></Field>
        <Field label="Categoria"><CategorySelect value={f.category_id} onChange={set('category_id')} includeEmpty="Todas" /></Field>
        <Field label="Prioridade"><PrioritySelect value={f.priority} onChange={set('priority')} includeEmpty="Todas" /></Field>
        <div className="flex items-end gap-2 md:col-span-3 xl:col-span-6">
          <button className="btn-primary" onClick={run} disabled={busy}><Play size={15} /> Gerar</button>
          <a className="btn-outline" href={`/api/reports/${key}${qs({ ...params, format: 'xlsx' })}`}><FileSpreadsheet size={15} className="text-emerald-600" /> Exportar Excel</a>
          <a className="btn-outline" href={`/api/reports/${key}${qs({ ...params, format: 'pdf' })}`}><FileDown size={15} className="text-red-600" /> Exportar PDF</a>
        </div>
      </div>
      <ErrorBox error={err} />
      {busy ? <Spinner /> : rep && (
        <div>
          <div className="mb-2"><h2 className="text-lg font-semibold">{rep.title}</h2><p className="text-sm text-slate-500">{rep.subtitle}</p></div>
          <DataTable columns={columns} rows={rep.rows} />
        </div>
      )}
    </div>
  );
}
