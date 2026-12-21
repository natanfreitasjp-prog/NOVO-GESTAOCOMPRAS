import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';

const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

export function AppProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [meta, setMeta] = useState(null);
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [unread, setUnread] = useState(0);
  const [env, setEnv] = useState(null);
  const [version, setVersion] = useState(0); // força recarregar telas após alterações

  const toast = useCallback((msg, tone = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, msg, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  const loadRefs = useCallback(async () => {
    const [m, u, p, s] = await Promise.all([api.get('/api/meta'), api.get('/api/users/lookup'), api.get('/api/projects'), api.get('/api/suppliers')]);
    setMeta(m); setUsers(u); setProjects(p); setSuppliers(s);
  }, []);

  const refreshUnread = useCallback(() => api.get('/api/notifications?unread=1').then((r) => setUnread(r.unread)).catch(() => {}), []);

  useEffect(() => {
    api.get('/api/auth/status').then((s) => setEnv(s)).catch(() => setEnv({ environment: 'producao' }));
    api.get('/api/auth/me').then(setUser).catch(() => setUser(null));
    const onUnauth = () => setUser(null);
    window.addEventListener('cc:unauthorized', onUnauth);
    return () => window.removeEventListener('cc:unauthorized', onUnauth);
  }, []);

  useEffect(() => {
    if (!user) return;
    loadRefs();
    refreshUnread();
    const t = setInterval(refreshUnread, 60000);
    return () => clearInterval(t);
  }, [user, loadRefs, refreshUnread]);

  const value = useMemo(() => ({
    user, setUser, meta, users, projects, suppliers, loadRefs, toast, toasts, unread, refreshUnread, env,
    isCoord: user?.role === 'coordenador', isDemo: (env?.environment || user?.environment) === 'demo',
    version, bump: () => setVersion((v) => v + 1),
    taskStatus: (k) => meta?.taskStatuses.find((s) => s.key === k),
    priority: (k) => meta?.priorities.find((p) => p.key === k),
  }), [user, meta, users, projects, suppliers, loadRefs, toast, toasts, unread, refreshUnread, env, version]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useFetch(url, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const { version } = useApp();
  const load = useCallback(() => {
    if (!url) return Promise.resolve();
    setLoading(true);
    return api.get(url).then((d) => { setData(d); setError(null); }).catch((e) => setError(e.message)).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, ...deps]);
  useEffect(() => { load(); }, [load, version]);
  return { data, error, loading, reload: load, setData };
}
