import { Routes, Route, Navigate } from 'react-router-dom';
import clsx from 'clsx';
import { useApp } from './lib/store';
import Layout from './components/Layout';
import { Spinner } from './components/ui';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import DayCenter from './pages/DayCenter';
import Tasks from './pages/Tasks';
import Kanban from './pages/Kanban';
import Diary from './pages/Diary';
import CalendarPage from './pages/Calendar';
import ProcessList from './pages/ProcessList';
import ProcessDetail from './pages/ProcessDetail';
import Team from './pages/Team';
import Performance from './pages/Performance';
import Projects, { ProjectPage } from './pages/Projects';
import Reports from './pages/Reports';
import Notifications from './pages/Notifications';
import SettingsPage from './pages/Settings';
import Guide from './pages/Guide';

function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className={clsx('pointer-events-auto rounded-lg px-4 py-2.5 text-sm font-medium text-white shadow-lg', t.tone === 'error' ? 'bg-red-600' : 'bg-slate-900 dark:bg-slate-700')}>{t.msg}</div>
      ))}
    </div>
  );
}

export default function App() {
  const { user, meta } = useApp();
  if (user === undefined) return <Spinner className="h-full" />;
  if (!user) return <><Login /><Toasts /></>;
  if (!meta) return <Spinner className="h-full" />;
  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="dia" element={<DayCenter />} />
          <Route path="tarefas" element={<Tasks />} />
          <Route path="tarefas/:id" element={<Tasks />} />
          <Route path="kanban" element={<Kanban />} />
          <Route path="diario" element={<Diary />} />
          <Route path="calendario" element={<CalendarPage />} />
          <Route path="processos/:mod" element={<ProcessList />} />
          <Route path="processos/:mod/:id" element={<ProcessDetail />} />
          <Route path="equipe" element={<Team />} />
          <Route path="desempenho" element={<Performance />} />
          <Route path="projetos" element={<Projects />} />
          <Route path="projetos/:id" element={<ProjectPage />} />
          <Route path="relatorios" element={<Reports />} />
          <Route path="notificacoes" element={<Notifications />} />
          <Route path="configuracoes" element={<SettingsPage />} />
          <Route path="guia" element={<Guide />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <Toasts />
    </>
  );
}
