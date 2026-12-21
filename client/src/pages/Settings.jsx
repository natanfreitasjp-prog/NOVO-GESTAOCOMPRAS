import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Settings, Save, Plus, Download, PlugZap, DatabaseBackup, Play } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { fmtDateTime, fmtSize, fmtDate } from '../lib/format';
import { PageHeader, Tabs, Field, Spinner, DataTable, Chip, Modal, UserSelect, Empty } from '../components/ui';
import { AuditList } from '../components/shared';

const ALERTS = [
  ['alert.task_due_days', 'Tarefa próxima do vencimento (dias de antecedência)'], ['alert.task_stale_days', 'Tarefa sem atualização (dias)'],
  ['alert.po_delivery_days', 'Entrega de pedido/frete próxima (dias)'], ['alert.po_stale_days', 'Pedido sem atualização (dias)'],
  ['alert.rental_due_days', 'Locação próxima do vencimento (dias)'], ['alert.rental_stale_days', 'Locação sem atualização (dias)'],
  ['alert.service_contract_days', 'Contrato de serviço próximo do vencimento (dias)'], ['alert.freight_stale_days', 'Frete sem atualização (dias)'],
  ['alert.fiscal_pending_days', 'NF recebida e não lançada após (dias)'], ['alert.doc_stale_days', 'Documento fiscal sem atualização (dias)'],
];

function Suppliers() {
  const { toast, loadRefs, isCoord } = useApp();
  const [sp] = useSearchParams();
  const { data, loading, reload } = useFetch('/api/suppliers');
  const [form, setForm] = useState(null);
  if (loading && !data) return <Spinner />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div>
      <DataTable rows={data} toolbar={<button className="btn-primary btn-sm" onClick={() => setForm({ kind: 'Fornecedor' })}><Plus size={14} /> Novo</button>}
        onRowClick={(s) => setForm(s)} key={sp.get('q')}
        columns={[{ key: 'name', label: 'Nome', render: (s) => <b className="font-medium">{s.name}</b> }, { key: 'kind', label: 'Tipo' }, { key: 'cnpj', label: 'CNPJ' }, { key: 'contact', label: 'Contato' },
          { key: 'phone', label: 'Telefone' }, { key: 'email', label: 'E-mail' }, { key: 'erp_code', label: 'Cód. ERP' }, { key: 'active', label: 'Status', render: (s) => <Chip tone={s.active ? 'green' : 'slate'}>{s.active ? 'Ativo' : 'Inativo'}</Chip> }]} />
      {form && (
        <Modal open onClose={() => setForm(null)} title={form.id ? 'Editar cadastro' : 'Novo fornecedor / transportadora'} footer={<button className="btn-primary" onClick={async () => {
          try { if (form.id) await api.put(`/api/suppliers/${form.id}`, form); else await api.post('/api/suppliers', form); toast('Cadastro salvo'); setForm(null); reload(); loadRefs(); } catch (e) { toast(e.message, 'error'); }
        }}>Salvar</button>}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Nome *"><input className="input" value={form.name || ''} onChange={set('name')} /></Field>
            <Field label="Tipo"><select className="input" value={form.kind} onChange={set('kind')}><option>Fornecedor</option><option>Transportadora</option><option>Prestador de serviço</option></select></Field>
            <Field label="CNPJ"><input className="input" value={form.cnpj || ''} onChange={set('cnpj')} /></Field>
            <Field label="Código no ERP"><input className="input" value={form.erp_code || ''} onChange={set('erp_code')} /></Field>
            <Field label="Contato"><input className="input" value={form.contact || ''} onChange={set('contact')} /></Field>
            <Field label="Telefone"><input className="input" value={form.phone || ''} onChange={set('phone')} /></Field>
            <Field label="E-mail"><input className="input" value={form.email || ''} onChange={set('email')} /></Field>
            {form.id && isCoord && <Field label="Status"><select className="input" value={form.active ? '1' : '0'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}><option value="1">Ativo</option><option value="0">Inativo</option></select></Field>}
          </div>
        </Modal>
      )}
    </div>
  );
}

function Categories() {
  const { meta, toast, loadRefs } = useApp();
  const [nw, setNw] = useState({ name: '', color: '#6366f1', complexity: 2 });
  const upd = async (c, patch) => { try { await api.put(`/api/settings/categories/${c.id}`, patch); loadRefs(); } catch (e) { toast(e.message, 'error'); } };
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div>
        <div className="section-title mb-2">Categorias de atividade</div>
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {meta.categories.map((c) => (
            <div key={c.id} className="flex items-center gap-2 p-2">
              <input type="color" className="h-8 w-8 cursor-pointer rounded" value={c.color} onChange={(e) => upd(c, { color: e.target.value })} />
              <input className="input flex-1" defaultValue={c.name} onBlur={(e) => e.target.value !== c.name && upd(c, { name: e.target.value })} />
              <select className="input w-32" value={c.complexity} onChange={(e) => upd(c, { complexity: Number(e.target.value) })} title="Complexidade (peso nos indicadores)"><option value="1">Complex. baixa</option><option value="2">Complex. média</option><option value="3">Complex. alta</option></select>
              <button className={`btn-sm ${c.active ? 'btn-outline' : 'btn-ghost'}`} onClick={() => upd(c, { active: !c.active })}>{c.active ? 'Ativa' : 'Inativa'}</button>
            </div>
          ))}
          <div className="flex items-center gap-2 p-2">
            <input type="color" className="h-8 w-8 rounded" value={nw.color} onChange={(e) => setNw({ ...nw, color: e.target.value })} />
            <input className="input flex-1" placeholder="Nova categoria" value={nw.name} onChange={(e) => setNw({ ...nw, name: e.target.value })} />
            <button className="btn-primary btn-sm" disabled={!nw.name.trim()} onClick={async () => { try { await api.post('/api/settings/categories', nw); setNw({ name: '', color: '#6366f1', complexity: 2 }); loadRefs(); } catch (e) { toast(e.message, 'error'); } }}><Plus size={14} /> Adicionar</button>
          </div>
        </div>
      </div>
      <div>
        <div className="section-title mb-2">Prioridades</div>
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {meta.priorities.map((p) => (
            <div key={p.key} className="flex items-center gap-2 p-2">
              <input type="color" className="h-8 w-8 cursor-pointer rounded" value={p.color} onChange={async (e) => { await api.put(`/api/settings/priorities/${p.key}`, { color: e.target.value }); loadRefs(); }} />
              <input className="input flex-1" defaultValue={p.label} onBlur={async (e) => { if (e.target.value !== p.label) { await api.put(`/api/settings/priorities/${p.key}`, { label: e.target.value }); loadRefs(); } }} />
              <label className="flex items-center gap-1 text-xs text-slate-500">Peso <input type="number" step="0.5" min="0.5" className="input w-20" defaultValue={p.weight} onBlur={async (e) => { await api.put(`/api/settings/priorities/${p.key}`, { weight: Number(e.target.value) }).catch((er) => toast(er.message, 'error')); loadRefs(); }} /></label>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-400">O peso da prioridade e a complexidade da categoria compõem o volume ponderado dos indicadores de desempenho.</p>
      </div>
    </div>
  );
}

function Alerts() {
  const { meta, toast, loadRefs } = useApp();
  const [f, setF] = useState(meta.settings);
  return (
    <div className="max-w-2xl">
      <p className="mb-3 text-sm text-slate-500">Defina a antecedência e os limites que geram alertas automáticos na central de notificações.</p>
      <div className="card divide-y divide-slate-100 dark:divide-slate-800">
        {ALERTS.map(([k, l]) => (
          <div key={k} className="flex items-center gap-3 p-3"><span className="flex-1 text-sm">{l}</span><input type="number" min="0" max="365" className="input w-24" value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <button className="btn-primary" onClick={async () => { try { await api.put('/api/settings', Object.fromEntries(ALERTS.map(([k]) => [k, f[k]]))); toast('Configurações salvas'); loadRefs(); } catch (e) { toast(e.message, 'error'); } }}><Save size={15} /> Salvar</button>
        <button className="btn-outline" onClick={async () => { const r = await api.post('/api/admin/automations/run'); toast(`Verificação executada (${r.alerts_evaluated} alertas avaliados)`); }}><Play size={15} /> Executar verificação agora</button>
      </div>
    </div>
  );
}

function Integrations() {
  const { toast } = useApp();
  const { data, loading } = useFetch('/api/admin/integrations');
  const [testing, setTesting] = useState(false);
  if (loading && !data) return <Spinner />;
  const s = data.sankhya;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="card p-4">
        <div className="mb-2 flex items-center gap-2"><PlugZap size={18} className="text-brand-600" /><span className="font-semibold">ERP Sankhya</span><Chip tone={s.configured ? 'green' : 'slate'}>{s.configured ? 'Credenciais configuradas' : 'Não configurado'}</Chip></div>
        <p className="text-sm text-slate-500">{s.note}</p>
        <div className="mt-3 text-xs text-slate-500">
          <div><b>Modo de autenticação:</b> {s.mode}</div>
          {s.missing.length > 0 && <div className="mt-1"><b>Variáveis ausentes no .env:</b> {s.missing.join(', ')}</div>}
          <div className="mt-1"><b>Preparado para:</b> {s.capabilities.join(', ')}</div>
          <div className="mt-1"><b>Implementado hoje:</b> {s.implemented.join(', ')}. Nenhum dado do ERP é simulado.</div>
        </div>
        <button className="btn-outline mt-3" disabled={!s.configured || testing} onClick={async () => {
          setTesting(true); try { const r = await api.post('/api/admin/integrations/sankhya/test'); toast(r.message, r.ok ? 'ok' : 'error'); } finally { setTesting(false); }
        }}>{testing ? 'Testando…' : 'Testar conexão'}</button>
      </div>
      <div className="card p-4">
        <div className="mb-2 font-semibold">Canais de notificação</div>
        <ul className="space-y-2 text-sm">
          {data.channels.map((c) => (
            <li key={c.key} className="flex flex-wrap items-center gap-2">
              <span className="flex-1">{c.name}</span>
              {c.implemented ? <Chip tone="green">Ativo</Chip> : <Chip tone="slate">Estrutura preparada — não ativo</Chip>}
              {!c.implemented && c.requires.length > 0 && <span className="w-full text-xs text-slate-400">Requer: {c.requires.join(', ')}</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Backups() {
  const { toast } = useApp();
  const { data, loading, reload } = useFetch('/api/admin/backups');
  if (loading && !data) return <Spinner />;
  return (
    <div className="max-w-3xl">
      <p className="mb-3 text-sm text-slate-500">Um backup automático do banco é gerado diariamente (os 30 mais recentes são mantidos em <code>data/backups</code>).</p>
      <button className="btn-primary mb-3" onClick={async () => { try { await api.post('/api/admin/backups'); toast('Backup criado'); reload(); } catch (e) { toast(e.message, 'error'); } }}><DatabaseBackup size={15} /> Gerar backup agora</button>
      <div className="card divide-y divide-slate-100 dark:divide-slate-800">
        {!data.length && <Empty text="Nenhum backup ainda" />}
        {data.map((b) => (
          <div key={b.name} className="flex items-center gap-3 p-3 text-sm">
            <span className="flex-1 font-mono text-xs">{b.name}</span><span className="text-xs text-slate-400">{fmtSize(b.size)} · {fmtDateTime(b.created_at.replace('T', ' '))}</span>
            <a className="btn-ghost btn-sm" href={`/api/admin/backups/${encodeURIComponent(b.name)}`}><Download size={14} /></a>
          </div>
        ))}
      </div>
    </div>
  );
}

function Audit() {
  const [f, setF] = useState({});
  const { data, loading } = useFetch(`/api/audit${qs(f)}`);
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <UserSelect value={f.user_id} onChange={(v) => setF({ ...f, user_id: v })} includeEmpty="Todos os usuários" activeOnly={false} className="w-52" />
        <select className="input w-52" value={f.entity_type || ''} onChange={(e) => setF({ ...f, entity_type: e.target.value })}>
          <option value="">Todos os tipos</option>
          {[['task', 'Tarefas'], ['purchase_order', 'Pedidos'], ['rental', 'Locações'], ['service', 'Serviços'], ['freight', 'Fretes'], ['fiscal_doc', 'Documentos fiscais'], ['diary', 'Diário'], ['user', 'Usuários'], ['project', 'Projetos'], ['settings', 'Configurações']].map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <input type="date" className="input w-auto" value={f.from || ''} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <input type="date" className="input w-auto" value={f.to || ''} onChange={(e) => setF({ ...f, to: e.target.value })} />
      </div>
      {loading && !data ? <Spinner /> : <div className="card p-4"><AuditList items={data.map((a) => ({ ...a, field: `${a.entity_type}${a.entity_id ? ` #${a.entity_id}` : ''}${a.field ? ` · ${a.field}` : ''}` }))} /></div>}
    </div>
  );
}

export default function SettingsPage() {
  const { isCoord } = useApp();
  const [sp] = useSearchParams();
  const tabs = [
    { key: 'fornecedores', label: 'Fornecedores e transportadoras' },
    ...(isCoord ? [{ key: 'categorias', label: 'Categorias e prioridades' }, { key: 'alertas', label: 'Alertas' }, { key: 'integracoes', label: 'Integrações' }, { key: 'backup', label: 'Backup' }, { key: 'auditoria', label: 'Auditoria' }] : []),
  ];
  const [tab, setTab] = useState(sp.get('aba') || tabs[0].key);
  return (
    <div>
      <PageHeader title="Configurações e usuários" icon={Settings} subtitle={isCoord ? 'Cadastros, parâmetros, integrações, backup e auditoria' : 'Cadastros de apoio'} />
      <div className="mb-4"><Tabs value={tab} onChange={setTab} tabs={tabs} /></div>
      {tab === 'fornecedores' && <Suppliers />}
      {tab === 'categorias' && <Categories />}
      {tab === 'alertas' && <Alerts />}
      {tab === 'integracoes' && <Integrations />}
      {tab === 'backup' && <Backups />}
      {tab === 'auditoria' && <Audit />}
    </div>
  );
}
