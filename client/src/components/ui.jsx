import { useEffect, useMemo, useState } from 'react';
import { X, Loader2, ArrowUpDown, ArrowUp, ArrowDown, Inbox, Search } from 'lucide-react';
import clsx from 'clsx';
import { useApp } from '../lib/store';
import { initials, TONE } from '../lib/format';

export function Modal({ open, onClose, title, children, size = 'md', footer }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  const w = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-4xl', xl: 'max-w-6xl' }[size];
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-2 pt-[5vh] backdrop-blur-sm sm:p-4 sm:pt-[6vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={clsx('card w-full shadow-2xl', w)}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <h3 className="font-semibold">{title}</h3>
          <button className="btn-ghost btn-sm" onClick={onClose} aria-label="Fechar"><X size={18} /></button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">{footer}</div>}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, children, width = 'max-w-3xl' }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={clsx('h-full w-full overflow-y-auto bg-white shadow-2xl dark:bg-slate-900', width)}>{children}</div>
    </div>
  );
}

export function Avatar({ name, color, size = 28, url }) {
  if (url) return <img src={url} alt={name} title={name} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span title={name} className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: color || '#64748b', fontSize: size * 0.38 }}>{initials(name)}</span>
  );
}

export function Chip({ children, tone = 'slate', className }) {
  return <span className={clsx('chip', TONE[tone], className)}>{children}</span>;
}

export function ColorChip({ color, children }) {
  return (
    <span className="chip" style={{ background: `${color}1f`, color }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />{children}
    </span>
  );
}

export function TaskStatusChip({ status }) {
  const { taskStatus } = useApp();
  const s = taskStatus(status);
  return s ? <ColorChip color={s.color}>{s.label}</ColorChip> : null;
}
export function PriorityChip({ priority }) {
  const { priority: get } = useApp();
  const p = get(priority);
  return p ? <ColorChip color={p.color}>{p.label}</ColorChip> : null;
}
export function ProcessStatusChip({ mod, value }) {
  const s = mod.statuses.find((x) => x.label === value);
  return value ? <ColorChip color={s?.color || '#64748b'}>{value}</ColorChip> : null;
}
export function Flags({ flags = [] }) {
  return <div className="flex flex-wrap gap-1">{flags.map((f) => <Chip key={f.key} tone={f.tone}>{f.label}</Chip>)}</div>;
}

export function Spinner({ className }) {
  return <div className={clsx('flex items-center justify-center p-10 text-slate-400', className)}><Loader2 className="animate-spin" /></div>;
}
export function Empty({ text = 'Nenhum registro encontrado', icon: Icon = Inbox, children }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 p-8 text-center text-sm text-slate-400">
      <Icon size={28} strokeWidth={1.5} />
      <p>{text}</p>
      {children}
    </div>
  );
}
export function ErrorBox({ error }) {
  if (!error) return null;
  return <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">{error}</div>;
}

export function PageHeader({ title, subtitle, children, icon: Icon }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        {Icon && <div className="rounded-xl bg-brand-50 p-2 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"><Icon size={22} /></div>}
        <div>
          <h1 className="text-xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function Kpi({ label, value, icon: Icon, color = '#6366f1', hint, onClick, active }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={clsx('card flex items-center gap-3 p-4 text-left transition', onClick && 'hover:-translate-y-0.5 hover:shadow-md cursor-pointer', active && 'ring-2 ring-brand-500')}>
      {Icon && <div className="rounded-lg p-2" style={{ background: `${color}1a`, color }}><Icon size={20} /></div>}
      <div className="min-w-0">
        <div className={clsx("font-bold leading-tight", String(value ?? "").length > 9 ? "text-lg" : "text-2xl")}>{value ?? "—"}</div>
        <div className="text-xs leading-tight text-slate-500 dark:text-slate-400">{label}</div>
        {hint && <div className="truncate text-[11px] text-slate-400">{hint}</div>}
      </div>
    </button>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
      {tabs.map((t) => (
        <button key={t.key} onClick={() => onChange(t.key)}
          className={clsx('whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition cursor-pointer',
            value === t.key ? 'border-brand-600 text-brand-600 dark:text-brand-400' : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300')}>
          {t.label}{t.count !== undefined && <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 text-xs dark:bg-slate-800">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, className }) {
  return <label className={clsx('block', className)}><span className="label">{label}</span>{children}</label>;
}

export function UserSelect({ value, onChange, includeEmpty = 'Selecione', activeOnly = true, className, ...rest }) {
  const { users } = useApp();
  return (
    <select className={clsx('input', className)} value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)} {...rest}>
      {includeEmpty !== false && <option value="">{includeEmpty}</option>}
      {users.filter((u) => !activeOnly || u.active || u.id === value).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
    </select>
  );
}
export function ProjectSelect({ value, onChange, includeEmpty = 'Nenhum', className }) {
  const { projects } = useApp();
  return (
    <select className={clsx('input', className)} value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      <option value="">{includeEmpty}</option>
      {projects.map((p) => <option key={p.id} value={p.id}>{p.code ? `${p.code} — ` : ''}{p.name}</option>)}
    </select>
  );
}
export function SupplierSelect({ value, onChange, includeEmpty = 'Nenhum', kind, className }) {
  const { suppliers } = useApp();
  return (
    <select className={clsx('input', className)} value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      <option value="">{includeEmpty}</option>
      {suppliers.filter((s) => (s.active || s.id === value) && (!kind || s.kind === kind)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  );
}
export function CategorySelect({ value, onChange, includeEmpty = 'Sem categoria', className }) {
  const { meta } = useApp();
  return (
    <select className={clsx('input', className)} value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      <option value="">{includeEmpty}</option>
      {meta?.categories.filter((c) => c.active || c.id === value).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );
}
export function PrioritySelect({ value, onChange, includeEmpty, className }) {
  const { meta } = useApp();
  return (
    <select className={clsx('input', className)} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
      {includeEmpty && <option value="">{includeEmpty}</option>}
      {meta?.priorities.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
    </select>
  );
}

// Tabela com pesquisa e ordenação por coluna
export function DataTable({ columns, rows, onRowClick, searchable = true, initialSort, empty, pageSize = 50, toolbar, rowClassName }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(initialSort || null);
  const [limit, setLimit] = useState(pageSize);
  const filtered = useMemo(() => {
    let r = rows || [];
    if (q) {
      const s = q.toLowerCase();
      r = r.filter((row) => columns.some((c) => String(c.text ? c.text(row) : row[c.key] ?? '').toLowerCase().includes(s)));
    }
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      const val = (row) => (col?.sortValue ? col.sortValue(row) : row[sort.key]);
      r = [...r].sort((a, b) => {
        const va = val(a); const vb = val(b);
        if (va === vb) return 0;
        if (va === null || va === undefined || va === '') return 1;
        if (vb === null || vb === undefined || vb === '') return -1;
        const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'pt-BR', { numeric: true });
        return sort.dir === 'asc' ? cmp : -cmp;
      });
    }
    return r;
  }, [rows, q, sort, columns]);
  return (
    <div className="card overflow-hidden">
      {(searchable || toolbar) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
          {searchable && (
            <div className="relative w-full max-w-xs">
              <Search size={15} className="absolute top-2.5 left-2.5 text-slate-400" />
              <input className="input pl-8" placeholder="Pesquisar nesta lista…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          )}
          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">{toolbar}</div>
          <span className="text-xs text-slate-400">{filtered.length} registro(s)</span>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-800/50">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={clsx('th', c.sortable !== false && 'cursor-pointer select-none', c.className)}
                  onClick={() => c.sortable !== false && setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: c.key, dir: 'asc' }))}>
                  <span className="inline-flex items-center gap-1">{c.label}
                    {c.sortable !== false && (sort?.key === c.key ? (sort.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} className="opacity-30" />)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.slice(0, limit).map((row, i) => (
              <tr key={row.id ?? row.key ?? i} onClick={() => onRowClick?.(row)} className={clsx(onRowClick && 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40', rowClassName?.(row))}>
                {columns.map((c) => <td key={c.key} className={clsx('td', c.className)}>{c.render ? c.render(row) : row[c.key] ?? '—'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && (empty || <Empty />)}
        {filtered.length > limit && (
          <div className="p-3 text-center"><button className="btn-outline btn-sm" onClick={() => setLimit((l) => l + pageSize)}>Mostrar mais ({filtered.length - limit} restantes)</button></div>
        )}
      </div>
    </div>
  );
}

export function useConfirm() {
  const [state, setState] = useState(null);
  const confirm = (message, onYes) => setState({ message, onYes });
  const node = (
    <Modal open={!!state} onClose={() => setState(null)} title="Confirmar" size="sm"
      footer={<><button className="btn-outline" onClick={() => setState(null)}>Cancelar</button>
        <button className="btn-danger" onClick={() => { state.onYes(); setState(null); }}>Confirmar</button></>}>
      <p className="text-sm">{state?.message}</p>
    </Modal>
  );
  return [confirm, node];
}
