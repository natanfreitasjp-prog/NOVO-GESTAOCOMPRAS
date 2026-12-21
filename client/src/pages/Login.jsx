import { useState } from 'react';
import { LayoutDashboard, FlaskConical } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { Field, ErrorBox } from '../components/ui';

export default function Login() {
  const { setUser, env } = useApp();
  const setup = env?.needsSetup;
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr(null);
    if (setup && f.password !== f.confirm) return setErr('As senhas não conferem');
    setBusy(true);
    try {
      const u = await api.post(setup ? '/api/auth/setup' : '/api/auth/login', f);
      const me = await api.get('/api/auth/me');
      setUser(me || u);
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  return (
    <div className="flex min-h-full items-center justify-center bg-gradient-to-br from-brand-600 via-indigo-700 to-slate-900 p-4">
      <div className="card w-full max-w-md p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-brand-600 p-2.5 text-white"><LayoutDashboard /></div>
          <div>
            <h1 className="text-lg font-bold">Central de Gestão</h1>
            <p className="text-sm text-slate-500">Compras e Suprimentos</p>
          </div>
        </div>
        {env?.environment === 'demo' && (
          <div className="mb-4 rounded-lg bg-amber-100 p-3 text-xs text-amber-900">
            <div className="flex items-center gap-1 font-semibold"><FlaskConical size={14} /> Ambiente de demonstração</div>
            Dados fictícios. Acesso: <b>coordenador@demo.local</b> ou <b>ana@demo.local</b>, senha <b>demo1234</b>.
          </div>
        )}
        {setup && <p className="mb-4 rounded-lg bg-brand-50 p-3 text-sm text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">Primeiro acesso: cadastre o coordenador/administrador do sistema.</p>}
        <form onSubmit={submit} className="space-y-3">
          {setup && <Field label="Nome completo"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>}
          <Field label="E-mail"><input type="email" className="input" required autoFocus value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Senha"><input type="password" className="input" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
          {setup && <Field label="Confirmar senha"><input type="password" className="input" required value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></Field>}
          <ErrorBox error={err} />
          <button className="btn-primary w-full py-2.5" disabled={busy}>{setup ? 'Criar administrador e entrar' : 'Entrar'}</button>
        </form>
      </div>
    </div>
  );
}
