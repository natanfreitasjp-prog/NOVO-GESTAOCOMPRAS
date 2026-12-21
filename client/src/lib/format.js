export const fmtDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
export const fmtDateTime = (d) => (d ? `${fmtDate(d)} ${String(d).slice(11, 16)}` : '—');
export const fmtMoney = (v) => (v === null || v === undefined || v === '' ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
export const fmtNum = (v, d = 0) => (v === null || v === undefined ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d }));
export const fmtPct = (v) => (v === null || v === undefined ? '—' : `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`);
export const initials = (n = '') => n.split(/\s+/).filter((w) => w && w[0] === w[0].toUpperCase() && /[A-Za-zÀ-ú]/.test(w[0])).slice(0, 2).map((w) => w[0]).join('') || '?';
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const addDaysISO = (iso, n) => {
  const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const fmtSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export const TONE = {
  red: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  blue: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  green: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  slate: 'bg-slate-100 text-slate-600 dark:bg-slate-700/40 dark:text-slate-300',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
};
export const TRACKING_TONE = {
  'Atrasada': 'red', 'Vence hoje': 'amber', 'Próxima do vencimento': 'amber', 'No prazo': 'green',
  'Concluída no prazo': 'green', 'Concluída com atraso': 'violet', 'Cancelada': 'slate', 'Sem prazo': 'slate',
};

export const CAL_CATEGORIES = {
  tarefas: { label: 'Prazos de tarefas', color: '#6366f1' },
  entregas: { label: 'Entregas de pedidos', color: '#0ea5e9' },
  followups: { label: 'Follow-ups', color: '#14b8a6' },
  locacoes: { label: 'Locações', color: '#f97316' },
  contratacoes: { label: 'Contratações', color: '#a855f7' },
  fretes: { label: 'Coletas e entregas', color: '#84cc16' },
  fiscal: { label: 'Pendências fiscais', color: '#ec4899' },
  agenda: { label: 'Atividades programadas', color: '#64748b' },
  reunioes: { label: 'Reuniões e compromissos', color: '#eab308' },
};
