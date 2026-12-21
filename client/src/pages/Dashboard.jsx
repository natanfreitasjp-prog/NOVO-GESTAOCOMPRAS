import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutDashboard, ListTodo, CircleDot, PlayCircle, CheckCircle2, AlertTriangle, CalendarClock, Hourglass, Users2, ShoppingCart, Truck, Briefcase, Package, FileText, Clock, RotateCcw } from 'lucide-react';
import { useApp, useFetch } from '../lib/store';
import { qs } from '../lib/api';
import { fmtDate } from '../lib/format';
import { PageHeader, Kpi, Spinner, ErrorBox, UserSelect, ProjectSelect, CategorySelect, PrioritySelect, Flags, Chip, Empty } from '../components/ui';
import { ChartCard, Bars, Lines, Donut } from '../components/charts';
import { useTaskUI } from '../components/Layout';

export default function Dashboard() {
  const { isCoord, meta, users } = useApp();
  const [f, setF] = useState({});
  const { data, error, loading } = useFetch(`/api/insights/dashboard${qs(f)}`);
  const nav = useNavigate();
  const { openTask } = useTaskUI();
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const departamentos = [...new Set(users.map((u) => u.departamento).filter(Boolean))];
  const k = data?.kpis;
  const taskLink = (flag) => nav(`/tarefas${qs({ flag, assignee_id: f.user_id })}`);

  return (
    <div>
      <PageHeader title="Dashboard geral" subtitle={isCoord ? 'Visão consolidada das operações de Compras e Suprimentos' : 'Sua visão consolidada'} icon={LayoutDashboard} />
      <div className="card mb-5 grid grid-cols-2 gap-2 p-3 md:grid-cols-4 2xl:grid-cols-8">
        {isCoord && <UserSelect value={f.user_id} onChange={set('user_id')} includeEmpty="Todos os usuários" activeOnly={false} />}
        {isCoord && <select className="input" value={f.departamento || ''} onChange={set('departamento')}><option value="">Todos os departamentos</option>{departamentos.map((d) => <option key={d}>{d}</option>)}</select>}
        <ProjectSelect value={f.project_id} onChange={set('project_id')} includeEmpty="Todos os projetos" />
        <CategorySelect value={f.category_id} onChange={set('category_id')} includeEmpty="Todas as categorias" />
        <PrioritySelect value={f.priority} onChange={set('priority')} includeEmpty="Todas as prioridades" />
        <select className="input" value={f.status || ''} onChange={set('status')}><option value="">Todos os status</option>{meta.taskStatuses.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
        <input type="date" className="input" title="De" value={f.from || ''} onChange={set('from')} />
        <div className="flex gap-1"><input type="date" className="input" title="Até" value={f.to || ''} onChange={set('to')} />
          <button className="btn-ghost" title="Limpar filtros" onClick={() => setF({})}><RotateCcw size={15} /></button></div>
      </div>
      <ErrorBox error={error} />
      {loading && !data ? <Spinner /> : data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7">
            <Kpi label="Total de tarefas" value={k.total} icon={ListTodo} onClick={() => taskLink()} />
            <Kpi label="Em aberto (a fazer)" value={k.abertas} icon={CircleDot} color="#64748b" onClick={() => nav('/kanban')} />
            <Kpi label="Em andamento" value={k.em_andamento} icon={PlayCircle} color="#3b82f6" onClick={() => nav('/kanban')} />
            <Kpi label="Concluídas" value={k.concluidas} icon={CheckCircle2} color="#22c55e" />
            <Kpi label="Atrasadas" value={k.atrasadas} icon={AlertTriangle} color="#ef4444" onClick={() => taskLink('atrasadas')} />
            <Kpi label="Vencem hoje" value={k.vencem_hoje} icon={CalendarClock} color="#f59e0b" onClick={() => taskLink('hoje')} />
            <Kpi label="Próximas do vencimento" value={k.proximas} icon={Clock} color="#f97316" onClick={() => taskLink('proximas')} />
            <Kpi label="Aguardando terceiros/forn./aprov." value={k.aguardando_terceiros} icon={Hourglass} color="#a855f7" onClick={() => nav('/kanban')} />
            <Kpi label="Pedidos em andamento" value={k.pedidos_andamento} icon={ShoppingCart} color="#0ea5e9" onClick={() => nav('/processos/pedidos?flag=abertos')} />
            <Kpi label="Locações ativas" value={k.locacoes_ativas} icon={Truck} color="#f97316" onClick={() => nav('/processos/locacoes')} />
            <Kpi label="Serviços aguardando contratação" value={k.servicos_aguardando} icon={Briefcase} color="#a855f7" onClick={() => nav('/processos/servicos?flag=abertos')} />
            <Kpi label="Fretes em andamento" value={k.fretes_andamento} icon={Package} color="#84cc16" onClick={() => nav('/processos/fretes?flag=abertos')} />
            <Kpi label="NFs pendentes de lançamento" value={k.nf_pendentes} icon={FileText} color="#ec4899" onClick={() => nav('/processos/fiscal?flag=abertos')} />
            <Kpi label="Pedidos sem atualização" value={data.summaries.pedidos.sem_atualizacao} icon={Users2} color="#64748b" onClick={() => nav('/processos/pedidos?flag=sem_atualizacao')} />
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-3">
            <ChartCard title="Tarefas abertas x concluídas" subtitle="Últimas 12 semanas" className="xl:col-span-2">
              <Bars data={data.weeks} xKey="label" series={[{ key: 'abertas', label: 'Abertas' }, { key: 'concluidas', label: 'Concluídas' }]} />
            </ChartCard>
            <ChartCard title="Tarefas por status"><Donut data={data.byStatus} onSelect={() => nav('/kanban')} /></ChartCard>
            {isCoord && (
              <ChartCard title="Produtividade por colaborador" subtitle={`Concluídas de ${fmtDate(data.range.from)} a ${fmtDate(data.range.to)}`} className="xl:col-span-2">
                <Bars data={data.perUser} xKey="name" layout="vertical" stacked series={[{ key: 'no_prazo', label: 'No prazo', color: '#257de0' }, { key: 'fora_prazo', label: 'Fora do prazo', color: '#f47230' }]} />
              </ChartCard>
            )}
            <ChartCard title="Distribuição por categoria"><Donut data={data.byCategory} /></ChartCard>
            {isCoord && (
              <ChartCard title="Atividades atrasadas e pendentes por usuário" className="xl:col-span-2">
                <Bars data={data.perUser} xKey="name" layout="vertical" series={[{ key: 'atrasadas', label: 'Atrasadas', color: '#ec4647' }, { key: 'pendentes', label: 'Pendentes', color: '#257de0' }]} />
              </ChartCard>
            )}
            <ChartCard title="Evolução mensal" subtitle="Tarefas concluídas por mês">
              <Lines data={data.monthly} xKey="label" series={[{ key: 'concluidas', label: 'Concluídas' }]} />
            </ChartCard>
            <ChartCard title="Cumprimento de prazo mensal" subtitle="% das concluídas dentro do prazo">
              <Lines data={data.monthly} xKey="label" unit="%" series={[{ key: 'no_prazo', label: '% no prazo', color: '#00b894' }]} />
            </ChartCard>
          </div>

          <h2 className="mt-7 mb-3 text-base font-semibold">Gargalos operacionais</h2>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <div className="card xl:col-span-2">
              <div className="border-b border-slate-200 px-4 py-3 section-title dark:border-slate-800">Processos parados ou com alerta</div>
              {!data.bottlenecks.processes.length ? <Empty text="Nenhum processo com alerta" /> : (
                <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                  {data.bottlenecks.processes.map((p) => (
                    <li key={p.module + p.id} className="flex cursor-pointer flex-wrap items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/40" onClick={() => nav(`/processos/${p.module}/${p.id}`)}>
                      <span className="w-32 shrink-0 text-xs text-slate-400">{p.module_label}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{p.title}</span>
                      <span className="text-xs text-slate-500">{p.owner}</span>
                      <Flags flags={p.flags} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="space-y-4">
              <div className="card">
                <div className="border-b border-slate-200 px-4 py-3 section-title dark:border-slate-800">Projetos com mais pendências</div>
                {!data.bottlenecks.projects.length ? <Empty text="Sem pendências por projeto" /> : data.bottlenecks.projects.map((p) => (
                  <button key={p.id} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/40" onClick={() => nav(`/projetos/${p.id}`)}>
                    <span className="flex-1 truncate">{p.name}</span><Chip tone="slate">{p.abertas} abertas</Chip>{p.atrasadas > 0 && <Chip tone="red">{p.atrasadas} atrasadas</Chip>}
                  </button>
                ))}
              </div>
              <div className="card">
                <div className="border-b border-slate-200 px-4 py-3 section-title dark:border-slate-800">Tarefas mais atrasadas</div>
                {!data.bottlenecks.lateTasks.length ? <Empty text="Nenhuma tarefa atrasada" /> : data.bottlenecks.lateTasks.map((t) => (
                  <button key={t.id} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/40" onClick={() => openTask(t.id)}>
                    <span className="font-mono text-xs text-slate-400">{t.code}</span><span className="flex-1 truncate">{t.title}</span><Chip tone="red">{t.days_late}d</Chip>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
