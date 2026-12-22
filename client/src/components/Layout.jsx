import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import {
  LayoutDashboard, Sun, Moon, CalendarCheck, ListTodo, BookOpen, Columns3, ShoppingCart, Truck, Briefcase, Package, FileText,
  Users, TrendingUp, Building2, FileBarChart, Bell, Settings, Search, Plus, LogOut, Menu, KeyRound, CalendarDays, X, FlaskConical, BookOpenCheck, CircleHelp,
} from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { Avatar, Modal, Field } from './ui';
import TaskForm from './TaskForm';
import TaskDrawer from './TaskDrawer';

const TaskUI = createContext(null);
export const useTaskUI = () => useContext(TaskUI);

const NAV = [
  { group: 'Rotina', items: [
    { to: '/', label: 'Dashboard geral', icon: LayoutDashboard, end: true },
    { to: '/dia', label: 'Minha central do dia', icon: CalendarCheck },
    { to: '/tarefas', label: 'Minhas tarefas', icon: ListTodo },
    { to: '/diario', label: 'Diário de bordo', icon: BookOpen },
    { to: '/kanban', label: 'Quadro Kanban', icon: Columns3 },
    { to: '/calendario', label: 'Calendário e agenda', icon: CalendarDays },
  ] },
  { group: 'Processos', items: [
    { to: '/processos/pedidos', label: 'Pedidos de compras', icon: ShoppingCart },
    { to: '/processos/locacoes', label: 'Locações', icon: Truck },
    { to: '/processos/servicos', label: 'Contratação de serviços', icon: Briefcase },
    { to: '/processos/fretes', label: 'Fretes e envios', icon: Package },
    { to: '/processos/fiscal', label: 'Notas fiscais e CT-e', icon: FileText },
  ] },
  { group: 'Gestão', items: [
    { to: '/equipe', label: 'Equipe e usuários', icon: Users },
    { to: '/desempenho', label: 'Desempenho', icon: TrendingUp },
    { to: '/projetos', label: 'Projetos e obras', icon: Building2 },
    { to: '/relatorios', label: 'Relatórios', icon: FileBarChart, coord: true },
    { to: '/notificacoes', label: 'Notificações', icon: Bell, badge: true },
    { to: '/configuracoes', label: 'Configurações', icon: Settings },
    { to: '/guia', label: 'Guia de uso', icon: BookOpenCheck },
  ] },
];

function Sidebar({ open, onClose }) {
  const { isCoord, unread } = useApp();
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={onClose} />}
      <aside className={clsx('fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex h-14 items-center gap-2 border-b border-slate-200 px-4 dark:border-slate-800">
          <div className="rounded-lg bg-brand-600 p-1.5 text-white"><LayoutDashboard size={18} /></div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-wide">CENTRAL DE GESTÃO</div>
            <div className="text-[11px] text-slate-400">Compras e Suprimentos</div>
          </div>
          <button className="btn-ghost btn-sm ml-auto lg:hidden" onClick={onClose}><X size={18} /></button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-3">
          {NAV.map((g) => (
            <div key={g.group} className="mb-4">
              <div className="mb-1 px-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{g.group}</div>
              {g.items.filter((i) => !i.coord || isCoord).map((i) => (
                <NavLink key={i.to} to={i.to} end={i.end} onClick={onClose}
                  className={({ isActive }) => clsx('flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition',
                    isActive ? 'bg-brand-50 font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800')}>
                  <i.icon size={17} strokeWidth={1.8} />
                  <span className="flex-1">{i.label}</span>
                  {i.badge && unread > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[11px] font-semibold text-white">{unread > 99 ? '99+' : unread}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}

function GlobalSearch() {
  const [q, setQ] = useState('');
  const [res, setRes] = useState([]);
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const box = useRef();
  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); return; }
    const t = setTimeout(() => api.get(`/api/search?q=${encodeURIComponent(q)}`).then(setRes).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    const h = (e) => !box.current?.contains(e.target) && setOpen(false);
    const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); box.current?.querySelector('input')?.focus(); } };
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, []);
  return (
    <div ref={box} className="relative w-full max-w-md">
      <Search size={15} className="absolute top-2.5 left-3 text-slate-400" />
      <input className="input pl-9" placeholder="Pesquisa global (Ctrl+K): tarefas, pedidos, NF, fornecedores…" value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} />
      {open && q.length >= 2 && (
        <div className="card absolute z-50 mt-1 max-h-96 w-full overflow-y-auto p-1 shadow-xl">
          {!res.length && <div className="p-3 text-sm text-slate-400">Nada encontrado</div>}
          {res.map((r, i) => (
            <button key={i} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => { nav(r.link); setOpen(false); setQ(''); }}>
              <span className="w-28 shrink-0 truncate text-xs text-slate-400">{r.type}</span>
              <span className="flex-1 truncate">{r.title}</span>
              {r.sub && <span className="truncate text-xs text-slate-400">{r.sub}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function PasswordModal({ open, onClose }) {
  const { toast } = useApp();
  const [f, setF] = useState({ current: '', password: '', confirm: '' });
  const save = async () => {
    if (f.password !== f.confirm) return toast('As senhas não conferem', 'error');
    try { await api.post('/api/auth/password', f); toast('Senha alterada'); onClose(); setF({ current: '', password: '', confirm: '' }); }
    catch (e) { toast(e.message, 'error'); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Alterar senha" size="sm" footer={<button className="btn-primary" onClick={save}>Salvar</button>}>
      <div className="space-y-3">
        <Field label="Senha atual"><input type="password" className="input" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></Field>
        <Field label="Nova senha (mín. 8 caracteres)"><input type="password" className="input" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <Field label="Confirmar nova senha"><input type="password" className="input" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

export default function Layout() {
  const { user, setUser, unread, isDemo, isCoord } = useApp();
  const [sideOpen, setSideOpen] = useState(false);
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'));
  const [menu, setMenu] = useState(false);
  const [pwd, setPwd] = useState(false);
  const [taskId, setTaskId] = useState(null);
  const [newTask, setNewTask] = useState(null);
  const nav = useNavigate();
  const loc = useLocation();

  // /tarefas/:id abre o detalhe por cima da tela atual
  useEffect(() => {
    const m = loc.pathname.match(/^\/tarefas\/(\d+)$/);
    if (m) setTaskId(Number(m[1]));
  }, [loc.pathname]);

  const toggleTheme = () => {
    const d = !dark; setDark(d);
    document.documentElement.classList.toggle('dark', d);
    localStorage.theme = d ? 'dark' : 'light';
  };
  const logout = async () => { await api.post('/api/auth/logout'); setUser(null); nav('/'); };
  const closeTask = () => { setTaskId(null); if (/^\/tarefas\/\d+$/.test(loc.pathname)) nav('/tarefas', { replace: true }); };

  return (
    <TaskUI.Provider value={{ openTask: setTaskId, newTask: (defaults = {}) => setNewTask(defaults) }}>
      <div className="flex h-full">
        <Sidebar open={sideOpen} onClose={() => setSideOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col">
          {isDemo && (
            <div className="flex items-center justify-center gap-2 bg-amber-400 px-3 py-1 text-center text-xs font-semibold text-amber-950">
              <FlaskConical size={14} /> AMBIENTE DE DEMONSTRAÇÃO — todos os registros exibidos são fictícios e servem apenas para avaliação
            </div>
          )}
          <header className="flex h-14 items-center gap-3 border-b border-slate-200 bg-white/80 px-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80 sm:px-5">
            <button className="btn-ghost btn-sm lg:hidden" onClick={() => setSideOpen(true)} aria-label="Menu"><Menu size={20} /></button>
            <GlobalSearch />
            <div className="ml-auto flex items-center gap-1">
              <button className="btn-primary hidden sm:inline-flex" onClick={() => setNewTask({})}><Plus size={16} /> Nova tarefa</button>
              <button className="btn-primary sm:hidden" onClick={() => setNewTask({})} aria-label="Nova tarefa"><Plus size={16} /></button>
              <button className="btn-ghost" onClick={() => nav('/guia')} title="Guia de uso" aria-label="Guia de uso"><CircleHelp size={18} /></button>
              <button className="btn-ghost relative" onClick={() => nav('/notificacoes')} title="Notificações">
                <Bell size={18} />{unread > 0 && <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-red-500" />}
              </button>
              <button className="btn-ghost" onClick={toggleTheme} title={dark ? 'Modo claro' : 'Modo escuro'}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
              <div className="relative">
                <button className="flex items-center gap-2 rounded-lg p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" onClick={() => setMenu(!menu)}>
                  <Avatar name={user.name} color={user.avatar_color} url={user.avatar_url} size={30} />
                  <div className="hidden text-left leading-tight md:block">
                    <div className="text-sm font-medium">{user.name}</div>
                    <div className="text-[11px] text-slate-400">{isCoord ? 'Coordenador / Administrador' : 'Colaborador'}</div>
                  </div>
                </button>
                {menu && (
                  <div className="card absolute right-0 z-50 mt-1 w-48 p-1 shadow-xl" onMouseLeave={() => setMenu(false)}>
                    <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => { setPwd(true); setMenu(false); }}><KeyRound size={15} /> Alterar senha</button>
                    <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={logout}><LogOut size={15} /> Sair</button>
                  </div>
                )}
              </div>
            </div>
          </header>
          <main className="flex-1 overflow-y-auto p-3 sm:p-6"><Outlet /></main>
        </div>
      </div>
      <PasswordModal open={pwd} onClose={() => setPwd(false)} />
      {newTask && <TaskForm defaults={newTask} onClose={() => setNewTask(null)} onSaved={(t) => { setNewTask(null); setTaskId(t.id); }} />}
      {taskId && <TaskDrawer id={taskId} onClose={closeTask} onOpen={setTaskId} />}
    </TaskUI.Provider>
  );
}
