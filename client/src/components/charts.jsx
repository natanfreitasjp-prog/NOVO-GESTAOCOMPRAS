import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, LineChart, Line, PieChart, Pie, Cell } from 'recharts';

// Paleta categórica validada (ordem fixa)
export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const axis = { fontSize: 11, fill: 'currentColor' };
const grid = <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" strokeOpacity={0.12} />;
const tooltipStyle = { contentStyle: { borderRadius: 8, fontSize: 12, border: '1px solid #e2e8f0' }, cursor: { fill: 'rgba(148,163,184,.12)' } };

export function ChartCard({ title, subtitle, children, className = '', height = 260, action }) {
  return (
    <div className={`card p-4 ${className}`}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div><div className="section-title">{title}</div>{subtitle && <div className="text-xs text-slate-400">{subtitle}</div>}</div>
        {action}
      </div>
      <div style={{ height }} className="text-slate-500 dark:text-slate-400">{children}</div>
    </div>
  );
}

export function Bars({ data, xKey, series, stacked, layout = 'horizontal', height }) {
  const vertical = layout === 'vertical';
  return (
    <ResponsiveContainer width="100%" height={height || '100%'}>
      <BarChart data={data} layout={layout} margin={{ left: vertical ? 10 : -15, right: 10, top: 5 }} barGap={2}>
        {grid}
        {vertical ? <><XAxis type="number" tick={axis} allowDecimals={false} axisLine={false} tickLine={false} /><YAxis type="category" dataKey={xKey} tick={axis} width={120} axisLine={false} tickLine={false} /></>
          : <><XAxis dataKey={xKey} tick={axis} axisLine={false} tickLine={false} /><YAxis tick={axis} allowDecimals={false} axisLine={false} tickLine={false} /></>}
        <Tooltip {...tooltipStyle} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />}
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color || SERIES[i]} stackId={stacked ? 'a' : undefined}
            radius={stacked ? (i === series.length - 1 ? (vertical ? [0, 4, 4, 0] : [4, 4, 0, 0]) : 0) : vertical ? [0, 4, 4, 0] : [4, 4, 0, 0]}
            maxBarSize={28} stroke="var(--color-white, #fff)" strokeWidth={stacked ? 1 : 0} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Lines({ data, xKey, series, unit }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ left: -15, right: 10, top: 5 }}>
        {grid}
        <XAxis dataKey={xKey} tick={axis} axisLine={false} tickLine={false} />
        <YAxis tick={axis} allowDecimals={false} axisLine={false} tickLine={false} unit={unit} />
        <Tooltip {...tooltipStyle} cursor={{ stroke: '#94a3b8', strokeDasharray: '3 3' }} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />}
        {series.map((s, i) => <Line key={s.key} dataKey={s.key} name={s.label} stroke={s.color || SERIES[i]} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} connectNulls />)}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function Donut({ data, onSelect }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  const shown = data.filter((d) => d.value > 0);
  return (
    <div className="flex h-full items-center gap-3">
      <div className="relative h-full min-w-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={shown} dataKey="value" nameKey="label" innerRadius="58%" outerRadius="88%" paddingAngle={1} stroke="none" onClick={(d) => onSelect?.(d)}>
              {shown.map((d) => <Cell key={d.label} fill={d.color} className={onSelect ? 'cursor-pointer' : ''} />)}
            </Pie>
            <Tooltip contentStyle={tooltipStyle.contentStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">{total}</div>
          <div className="text-[11px]">total</div>
        </div>
      </div>
      <ul className="max-h-full w-40 shrink-0 space-y-1 overflow-y-auto text-xs">
        {shown.map((d) => (
          <li key={d.label} className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: d.color }} />
            <span className="flex-1 truncate">{d.label}</span><b>{d.value}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
