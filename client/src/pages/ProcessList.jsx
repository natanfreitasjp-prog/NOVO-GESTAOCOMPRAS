import { useMemo, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Icons } from '../lib/icons';
import { useApp, useFetch } from '../lib/store';
import { qs } from '../lib/api';
import { fmtDate, fmtMoney, fmtNum, todayISO, addDaysISO } from '../lib/format';
import { PageHeader, DataTable, Spinner, Kpi, Flags, ProcessStatusChip, UserSelect, ProjectSelect, SupplierSelect, Tabs, Empty } from '../components/ui';
import ProcessForm from '../components/ProcessForm';

const FLAG_OPTIONS = {
  pedidos: [['abertos', 'Em andamento'], ['atrasado', 'Entrega atrasada'], ['vencendo', 'Entrega próxima'], ['sem_atualizacao', 'Sem atualização'], ['followup', 'Follow-up pendente']],
  locacoes: [['abertos', 'Não encerradas'], ['vencendo', 'Próximas do vencimento'], ['atrasado', 'Devolução atrasada'], ['sem_atualizacao', 'Sem atualização']],
  servicos: [['abertos', 'Em andamento'], ['atrasado', 'Contratação atrasada'], ['contrato_vencendo', 'Contrato vencendo'], ['contrato_vencido', 'Contrato vencido'], ['sem_atualizacao', 'Sem atualização']],
  fretes: [['abertos', 'Pendentes'], ['atrasado', 'Entrega atrasada'], ['ocorrencia', 'Com ocorrência'], ['sem_atualizacao', 'Sem atualização']],
  fiscal: [['abertos', 'Pendentes'], ['nao_lancada', 'Recebida e não lançada'], ['conferencia', 'Pendente de conferência'], ['divergencia', 'Divergência fiscal'], ['cte_sem_frete', 'CT-e sem frete'], ['sem_pedido', 'Sem pedido vinculado'], ['sem_atualizacao', 'Sem atualização']],
};

function kpisFor(mod, s, setFlag) {
  const K = (label, value, icon, color, flag, hint) => ({ label, value, icon, color, flag, hint });
  const map = {
    pedidos: [K('Em andamento', s.abertos, Icons.ShoppingCart, '#0ea5e9', 'abertos', fmtMoney(s.valor_aberto)), K('Entregas atrasadas', s.atrasados, Icons.AlertTriangle, '#ef4444', 'atrasado'),
      K('Entregas próximas', s.vencendo, Icons.CalendarClock, '#f59e0b', 'vencendo'), K('Sem atualização', s.sem_atualizacao, Icons.Clock, '#64748b', 'sem_atualizacao'), K('Follow-ups pendentes', s.followups_hoje, Icons.PhoneCall, '#14b8a6', 'followup')],
    locacoes: [K('Locações ativas', s.ativas, Icons.Truck, '#22c55e', 'abertos', `${s.equipamentos_ativos} equipamento(s)`), K('Valor mensal comprometido', fmtMoney(s.valor_mensal), Icons.Wallet, '#6366f1'),
      K('Próximas do vencimento', s.vencendo, Icons.CalendarClock, '#f59e0b', 'vencendo'), K('Devolução atrasada', s.atrasados, Icons.AlertTriangle, '#ef4444', 'atrasado'), K('Sem atualização', s.sem_atualizacao, Icons.Clock, '#64748b', 'sem_atualizacao')],
    servicos: [K('Em execução', s.em_execucao, Icons.Hammer, '#3b82f6'), K('Aguardando contratação', s.aguardando_contratacao, Icons.Hourglass, '#a855f7', 'abertos'),
      K('Contratos vencendo', s.contratos_vencendo, Icons.CalendarClock, '#f59e0b', 'contrato_vencendo'), K('Contratação atrasada', s.atrasados, Icons.AlertTriangle, '#ef4444', 'atrasado'), K('Sem atualização', s.sem_atualizacao, Icons.Clock, '#64748b', 'sem_atualizacao')],
    fretes: [K('Em andamento', s.em_andamento, Icons.Package, '#84cc16', 'abertos'), K('Entregas atrasadas', s.atrasados, Icons.AlertTriangle, '#ef4444', 'atrasado'),
      K('Com ocorrência', s.ocorrencias, Icons.Siren, '#f97316', 'ocorrencia'), K('Sem atualização', s.sem_atualizacao, Icons.Clock, '#64748b', 'sem_atualizacao')],
    fiscal: [K('Documentos pendentes', s.pendentes, Icons.FileText, '#ec4899', 'abertos'), K('Recebidas e não lançadas', s.nao_lancadas, Icons.FileWarning, '#ef4444', 'nao_lancada'),
      K('Divergências', s.divergencias, Icons.AlertOctagon, '#f97316', 'divergencia'), K('Sem pedido / CT-e sem frete', `${s.sem_pedido} / ${s.cte_sem_frete}`, Icons.Unlink, '#f59e0b', 'sem_pedido'),
      K('Tempo médio receb.→ERP', s.tempo_medio_lancamento !== null ? `${fmtNum(s.tempo_medio_lancamento, 1)} d` : '—', Icons.Timer, '#6366f1')],
  };
  return map[mod.key] || [];
}

function RentalTimeline({ rows, onOpen }) {
  const start = addDaysISO(todayISO(), -30);
  const days = 120;
  const toX = (d) => Math.max(0, Math.min(100, ((new Date(d + 'T12:00:00') - new Date(start + 'T12:00:00')) / 86400000 / days) * 100));
  const active = rows.filter((r) => r.start_date && !r.closed);
  const months = [];
  for (let i = 0; i <= 4; i++) { const d = new Date(start + 'T12:00:00'); d.setMonth(d.getMonth() + i, 1); const iso = d.toISOString().slice(0, 10); if (iso >= start) months.push(iso); }
  if (!active.length) return <Empty text="Nenhuma locação em aberto com data de início" />;
  return (
    <div className="card overflow-x-auto p-4">
      <div className="min-w-[720px]">
        <div className="relative mb-2 ml-56 h-5 text-[11px] text-slate-400">
          {months.map((m) => <span key={m} className="absolute" style={{ left: `${toX(m)}%` }}>{new Date(m + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })}</span>)}
          <span className="absolute top-4 h-[calc(100%+9999px)] border-l-2 border-red-400" style={{ left: `${toX(todayISO())}%` }} />
        </div>
        <div className="relative">
          <div className="pointer-events-none absolute top-0 bottom-0 ml-56 w-[calc(100%-14rem)]"><div className="absolute top-0 bottom-0 border-l-2 border-dashed border-red-400" style={{ left: `${toX(todayISO())}%` }} title="Hoje" /></div>
          {active.map((r) => {
            const end = r.returned_at || r.expected_return || addDaysISO(todayISO(), 30);
            const late = r.flags.some((f) => f.key === 'atrasado');
            const soon = r.flags.some((f) => f.key === 'vencendo');
            return (
              <div key={r.id} className="flex cursor-pointer items-center py-1 hover:bg-slate-50 dark:hover:bg-slate-800/40" onClick={() => onOpen(r)}>
                <div className="w-56 shrink-0 truncate pr-2 text-sm"><b>{r.equipment}</b> <span className="text-xs text-slate-400">{r.project_id_label}</span></div>
                <div className="relative h-6 flex-1">
                  <div className={`absolute top-1 h-4 rounded ${late ? 'bg-red-500' : soon ? 'bg-amber-500' : 'bg-emerald-500'}`}
                    style={{ left: `${toX(r.start_date)}%`, width: `${Math.max(1, toX(end) - toX(r.start_date))}%` }} title={`${fmtDate(r.start_date)} → ${fmtDate(end)}`} />
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex gap-4 text-xs text-slate-500"><span className="flex items-center gap-1"><span className="h-2 w-3 rounded bg-emerald-500" /> Em dia</span><span className="flex items-center gap-1"><span className="h-2 w-3 rounded bg-amber-500" /> Vencendo</span><span className="flex items-center gap-1"><span className="h-2 w-3 rounded bg-red-500" /> Devolução atrasada</span><span className="flex items-center gap-1"><span className="h-3 border-l-2 border-dashed border-red-400" /> Hoje</span></div>
      </div>
    </div>
  );
}

export default function ProcessList() {
  const { mod: key } = useParams();
  const { meta, isCoord } = useApp();
  const mod = meta.modules[key];
  const [sp, setSp] = useSearchParams();
  const [f, setF] = useState({ flag: sp.get('flag') || '' });
  const [view, setView] = useState('lista');
  const [form, setForm] = useState(false);
  const nav = useNavigate();
  const { data, loading } = useFetch(mod ? `/api/p/${key}${qs(f)}` : null, [key]);
  const set = (k) => (v) => { setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v })); setSp({}); };
  const columns = useMemo(() => {
    if (!mod) return [];
    const cols = mod.fields.filter((x) => x.list).map((x) => {
      const ref = ['user', 'supplier', 'project', 'purchase_order', 'freight'].includes(x.type);
      return {
        key: ref ? `${x.name}_label` : x.name, label: x.label,
        render: (r) => x.type === 'status' ? <ProcessStatusChip mod={mod} value={r[x.name]} /> : x.type === 'date' ? fmtDate(r[x.name]) : x.type === 'money' ? fmtMoney(r[x.name]) : ref ? r[`${x.name}_label`] || '—' : x.name === mod.titleField ? <b>{r[x.name]}</b> : r[x.name] || '—',
        sortValue: x.type === 'status' ? (r) => mod.statuses.findIndex((s) => s.label === r[x.name]) : undefined,
      };
    });
    cols.push({ key: 'days_without_update', label: 'Últ. atualização', render: (r) => (r.last_update ? `${fmtDate(r.last_update)}` : '—') });
    cols.push({ key: 'flags', label: 'Alertas', render: (r) => <Flags flags={r.flags} />, sortValue: (r) => -r.flags.length });
    return cols;
  }, [mod]);
  if (!mod) return <Empty text="Módulo não encontrado" />;
  const Icon = Icons[mod.icon] || Icons.Folder;
  const s = data?.summary;
  return (
    <div>
      <PageHeader title={mod.label} icon={Icon} subtitle={`Controle e acompanhamento — ${mod.statuses.length} etapas de status`}>
        <a className="btn-outline" href={`/api/p/${key}/export${qs({ ...f, format: 'pdf' })}`} title="Exportar a lista filtrada em PDF"><Icons.FileDown size={15} className="text-red-600" /> PDF</a>
        <a className="btn-outline" href={`/api/p/${key}/export${qs({ ...f, format: 'xlsx' })}`} title="Exportar a lista filtrada em Excel"><Icons.FileSpreadsheet size={15} className="text-emerald-600" /> Excel</a>
        <button className="btn-primary" onClick={() => setForm(true)}><Icons.Plus size={16} /> Novo</button>
      </PageHeader>
      {s && (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {kpisFor(mod, s).map((k) => <Kpi key={k.label} {...k} active={k.flag && f.flag === k.flag} onClick={k.flag ? () => set('flag')(f.flag === k.flag ? '' : k.flag) : undefined} />)}
        </div>
      )}
      {key === 'locacoes' && <div className="mb-3"><Tabs value={view} onChange={setView} tabs={[{ key: 'lista', label: 'Lista' }, { key: 'calendario', label: 'Calendário de locações' }]} /></div>}
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-5">
        <select className="input" value={f.flag} onChange={set('flag')}><option value="">Todos</option>{FLAG_OPTIONS[key]?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="input" value={f.status || ''} onChange={set('status')}><option value="">Todos os status</option>{mod.statuses.map((x) => <option key={x.label}>{x.label}</option>)}</select>
        <UserSelect value={f.owner_id} onChange={set('owner_id')} includeEmpty="Todos os responsáveis" activeOnly={false} />
        <ProjectSelect value={f.project_id} onChange={set('project_id')} includeEmpty="Todos os projetos" />
        <SupplierSelect value={f.supplier_id || f.carrier_id} onChange={key === 'fretes' ? set('carrier_id') : set('supplier_id')} includeEmpty={key === 'fretes' ? 'Todas as transportadoras' : 'Todos os fornecedores'} kind={key === 'fretes' ? 'Transportadora' : undefined} />
      </div>
      {loading && !data ? <Spinner /> : view === 'calendario' ? <RentalTimeline rows={data.rows} onOpen={(r) => nav(`/processos/${key}/${r.id}`)} /> : (
        <DataTable columns={columns} rows={data?.rows || []} onRowClick={(r) => nav(`/processos/${key}/${r.id}`)}
          rowClassName={(r) => (r.flags.some((x) => x.tone === 'red') ? 'bg-red-50/40 dark:bg-red-500/5' : '')} />
      )}
      {form && <ProcessForm mod={mod} onClose={() => setForm(false)} onSaved={(r) => { setForm(false); nav(`/processos/${key}/${r.id}`); }} />}
      {!isCoord && <p className="mt-3 text-xs text-slate-400">Você pode consultar todos os registros do departamento e atualizar os que estão sob sua responsabilidade.</p>}
    </div>
  );
}
