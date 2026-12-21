import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TrendingUp, Info, Target, Trash2, Plus } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { fmtDate, fmtPct, fmtNum } from '../lib/format';
import { PageHeader, DataTable, Spinner, Avatar, Tabs, Kpi, Chip, Modal, Field, UserSelect } from '../components/ui';
import { ChartCard, Bars, Lines } from '../components/charts';

const RANK = [['indice', 'Índice composto'], ['cumprimento_prazo', 'Cumprimento de prazo'], ['taxa_conclusao', 'Taxa de conclusão'], ['pontos', 'Volume ponderado'], ['concluidas', 'Tarefas concluídas'], ['atividades', 'Atividades realizadas']];
const METRICS = { taxa_conclusao: 'Taxa de conclusão (%)', cumprimento_prazo: 'Cumprimento de prazo (%)', tarefas_concluidas: 'Tarefas concluídas', max_atrasadas: 'Máximo de tarefas atrasadas' };

function goalStatus(g, r) {
  if (!r) return null;
  const v = { taxa_conclusao: r.taxa_conclusao, cumprimento_prazo: r.cumprimento_prazo, tarefas_concluidas: r.concluidas, max_atrasadas: r.atrasadas }[g.metric];
  if (v === null || v === undefined) return null;
  const ok = g.metric === 'max_atrasadas' ? v <= g.target : v >= g.target;
  return { v, ok };
}

export default function Performance() {
  const { isCoord, toast } = useApp();
  const [sp] = useSearchParams();
  const [period, setPeriod] = useState('mes');
  const [custom, setCustom] = useState({});
  const [uid, setUid] = useState(sp.get('user') ? Number(sp.get('user')) : null);
  const [rank, setRank] = useState('indice');
  const [goal, setGoal] = useState(null);
  const params = period === 'personalizado' ? { ...custom, user_id: uid } : { period, user_id: uid };
  const { data, loading, reload } = useFetch(`/api/insights/performance${qs(params)}`);
  if (loading && !data) return <Spinner />;
  const rows = data.rows.filter((r) => r.atribuidas || r.pendentes || r.concluidas);
  const sel = uid ? data.rows.find((r) => r.user_id === uid) : null;
  const ranked = [...rows].sort((a, b) => (b[rank] ?? -1) - (a[rank] ?? -1));
  const cols = [
    { key: 'name', label: 'Colaborador', render: (r) => <span className="flex items-center gap-2"><Avatar name={r.name} color={r.avatar_color} size={24} />{r.name}</span> },
    { key: 'atribuidas', label: 'Atribuídas' }, { key: 'concluidas', label: 'Concluídas' }, { key: 'em_andamento', label: 'Em andamento' },
    { key: 'pendentes', label: 'Pendentes' }, { key: 'atrasadas', label: 'Atrasadas', render: (r) => (r.atrasadas ? <Chip tone="red">{r.atrasadas}</Chip> : 0) },
    { key: 'no_prazo', label: 'No prazo' }, { key: 'fora_prazo', label: 'Fora do prazo' },
    { key: 'taxa_conclusao', label: '% Conclusão', render: (r) => fmtPct(r.taxa_conclusao) },
    { key: 'cumprimento_prazo', label: '% Prazo', render: (r) => fmtPct(r.cumprimento_prazo) },
    { key: 'taxa_atraso', label: '% Atraso', render: (r) => fmtPct(r.taxa_atraso) },
    { key: 'tempo_medio', label: 'Tempo médio', render: (r) => (r.tempo_medio !== null ? `${fmtNum(r.tempo_medio, 1)} d` : '—') },
    { key: 'atividades', label: 'Atividades no período' }, { key: 'sem_atualizacao', label: 'Sem atualização' },
    { key: 'carga_atual', label: 'Carga atual', render: (r) => fmtNum(r.carga_atual, 1) },
    { key: 'indice', label: 'Índice', render: (r) => (r.indice !== null ? <b>{r.indice}</b> : '—') },
  ];
  return (
    <div>
      <PageHeader title="Desempenho e produtividade" icon={TrendingUp} subtitle={`Período: ${fmtDate(data.from)} a ${fmtDate(data.to)}`}>
        {isCoord && <UserSelect value={uid} onChange={setUid} includeEmpty="Toda a equipe" className="w-52" />}
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Tabs value={period} onChange={setPeriod} tabs={[{ key: 'dia', label: 'Dia' }, { key: 'semana', label: 'Semana' }, { key: 'mes', label: 'Mês' }, { key: 'trimestre', label: 'Trimestre' }, { key: 'ano', label: 'Ano' }, { key: 'personalizado', label: 'Personalizado' }]} />
        {period === 'personalizado' && <><input type="date" className="input w-auto" value={custom.from || ''} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /><input type="date" className="input w-auto" value={custom.to || ''} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></>}
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Kpi label="Tarefas atribuídas" value={(sel || data.team).atribuidas} />
        <Kpi label="Concluídas no período" value={(sel || data.team).concluidas} color="#22c55e" />
        <Kpi label="Taxa de conclusão" value={fmtPct((sel || data.team).taxa_conclusao)} color="#3b82f6" />
        <Kpi label="Cumprimento de prazo" value={fmtPct((sel || data.team).cumprimento_prazo)} color="#14b8a6" />
        <Kpi label="Atrasadas agora" value={(sel || data.team).atrasadas} color="#ef4444" />
      </div>
      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        {sel && data.series ? (
          <>
            <ChartCard title={`Evolução mensal — ${sel.name}`} subtitle="Concluídas por mês" className="xl:col-span-2"><Bars data={data.series} xKey="label" series={[{ key: 'concluidas', label: 'Concluídas' }]} /></ChartCard>
            <ChartCard title="% concluídas no prazo"><Lines data={data.series} xKey="label" unit="%" series={[{ key: 'no_prazo', label: '% no prazo', color: '#00b894' }]} /></ChartCard>
          </>
        ) : (
          <ChartCard title="Concluídas no prazo x fora do prazo" className="xl:col-span-2"><Bars data={rows} xKey="name" layout="vertical" stacked series={[{ key: 'no_prazo', label: 'No prazo', color: '#257de0' }, { key: 'fora_prazo', label: 'Fora do prazo', color: '#f47230' }]} /></ChartCard>
        )}
        <div className="card p-4">
          <div className="mb-2 flex items-center gap-2"><span className="section-title">Ranking</span>
            <select className="input ml-auto w-auto py-1 text-xs" value={rank} onChange={(e) => setRank(e.target.value)}>{RANK.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <ol className="space-y-1">
            {ranked.map((r, i) => (
              <li key={r.user_id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50" onClick={() => isCoord && setUid(r.user_id)}>
                <span className={`w-6 text-center font-bold ${i < 3 ? 'text-amber-500' : 'text-slate-400'}`}>{i + 1}º</span>
                <Avatar name={r.name} color={r.avatar_color} size={22} /><span className="flex-1 truncate">{r.name}</span>
                <b>{['cumprimento_prazo', 'taxa_conclusao'].includes(rank) ? fmtPct(r[rank]) : r[rank] ?? '—'}</b>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <DataTable columns={cols} rows={rows} initialSort={{ key: 'indice', dir: 'desc' }} onRowClick={isCoord ? (r) => setUid(r.user_id) : undefined} />
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card p-4 text-xs text-slate-500">
          <div className="mb-2 flex items-center gap-1 text-sm font-semibold text-slate-700 dark:text-slate-200"><Info size={15} /> Como os indicadores são calculados</div>
          <ul className="list-inside list-disc space-y-1">
            <li><b>Taxa de conclusão</b> = concluídas no período ÷ tarefas atribuídas ativas no período.</li>
            <li><b>Cumprimento de prazo</b> = concluídas dentro do prazo ÷ concluídas.</li>
            <li><b>Volume ponderado</b> soma as concluídas pelo peso da prioridade × complexidade (concluídas com atraso valem 60%).</li>
            <li><b>Índice composto (0–100)</b>: 30% prazo, 20% conclusão, 25% volume ponderado, 15% ausência de atraso e 10% carga atual em execução — não mede só quantidade.</li>
            <li>Tarefas <b>canceladas</b>, marcadas como <b>duplicadas</b> ou <b>retiradas</b>/transferidas não prejudicam o colaborador.</li>
            <li>Alterações de prazo ficam registradas; o atraso é medido contra o prazo vigente aprovado e o prazo original é preservado no histórico.</li>
          </ul>
        </div>
        <div className="card p-4">
          <div className="mb-2 flex items-center gap-2"><Target size={16} className="text-brand-600" /><span className="section-title">Metas</span>
            {isCoord && <button className="btn-outline btn-sm ml-auto" onClick={() => setGoal({ metric: 'cumprimento_prazo', target: 90, period: 'mes' })}><Plus size={14} /> Nova meta</button>}</div>
          {!data.goals.length ? <p className="text-sm text-slate-400">Nenhuma meta cadastrada.</p> : (
            <ul className="space-y-1.5 text-sm">
              {data.goals.map((g) => {
                const r = g.user_id ? data.rows.find((x) => x.user_id === g.user_id) : { ...data.team, atrasadas: data.team.atrasadas };
                const st = goalStatus(g, r);
                return (
                  <li key={g.id} className="flex items-center gap-2">
                    <span className="flex-1">{METRICS[g.metric]}: <b>{g.target}</b> — {g.user_id ? data.rows.find((x) => x.user_id === g.user_id)?.name || 'Usuário' : 'Equipe'}</span>
                    {st && <Chip tone={st.ok ? 'green' : 'amber'}>Atual: {fmtNum(st.v, 1)}</Chip>}
                    {isCoord && <button className="btn-ghost btn-sm" onClick={async () => { await api.del(`/api/goals/${g.id}`); reload(); }}><Trash2 size={13} /></button>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
      {goal && (
        <Modal open onClose={() => setGoal(null)} title="Nova meta" size="sm" footer={<button className="btn-primary" onClick={async () => {
          try { await api.post('/api/goals', goal); toast('Meta criada'); setGoal(null); reload(); } catch (e) { toast(e.message, 'error'); }
        }}>Salvar</button>}>
          <div className="space-y-3">
            <Field label="Indicador"><select className="input" value={goal.metric} onChange={(e) => setGoal({ ...goal, metric: e.target.value })}>{Object.entries(METRICS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Meta"><input type="number" className="input" value={goal.target} onChange={(e) => setGoal({ ...goal, target: e.target.value })} /></Field>
            <Field label="Aplica-se a"><UserSelect value={goal.user_id} onChange={(v) => setGoal({ ...goal, user_id: v })} includeEmpty="Toda a equipe" /></Field>
            <Field label="Descrição"><input className="input" value={goal.description || ''} onChange={(e) => setGoal({ ...goal, description: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
    </div>
  );
}
