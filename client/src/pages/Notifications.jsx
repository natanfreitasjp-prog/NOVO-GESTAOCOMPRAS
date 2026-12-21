import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { fmtDateTime } from '../lib/format';
import { PageHeader, Spinner, Empty, Chip } from '../components/ui';

const TYPES = {
  tarefa_atribuida: ['Atribuição', 'blue'], tarefa_vencendo: ['Prazo', 'amber'], tarefa_atrasada: ['Atraso', 'red'], responsavel_alterado: ['Responsável', 'violet'],
  prazo_alterado: ['Prazo', 'violet'], novo_comentario: ['Comentário', 'blue'], pedido_sem_atualizacao: ['Pedido', 'slate'], entrega_proxima: ['Entrega', 'amber'],
  entrega_atrasada: ['Entrega', 'red'], followup: ['Follow-up', 'blue'], locacao_vencendo: ['Locação', 'amber'], locacao_atrasada: ['Locação', 'red'], locacao_renovacao: ['Locação', 'amber'],
  locacao_sem_atualizacao: ['Locação', 'slate'], documento_fiscal: ['Fiscal', 'red'], frete_ocorrencia: ['Frete', 'red'], frete: ['Frete', 'amber'], contrato_vencendo: ['Contrato', 'amber'],
  sem_atualizacao: ['Sem atualização', 'slate'], solicitacao_prazo: ['Solicitação', 'violet'], processo_atribuido: ['Atribuição', 'blue'], status_tarefa: ['Status', 'green'],
};

export default function Notifications() {
  const { refreshUnread } = useApp();
  const { data, loading, reload } = useFetch('/api/notifications');
  const nav = useNavigate();
  const open = async (n) => {
    if (!n.read_at) { await api.post(`/api/notifications/${n.id}/read`); refreshUnread(); }
    if (n.link) nav(n.link); else reload();
  };
  if (loading && !data) return <Spinner />;
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Central de notificações" icon={Bell} subtitle={`${data.unread} não lida(s) · alertas automáticos verificados a cada 15 minutos`}>
        <button className="btn-outline" onClick={async () => { await api.post('/api/notifications/read-all'); refreshUnread(); reload(); }}><CheckCheck size={15} /> Marcar todas como lidas</button>
      </PageHeader>
      <div className="card divide-y divide-slate-100 dark:divide-slate-800">
        {!data.rows.length && <Empty text="Nenhuma notificação" icon={Bell} />}
        {data.rows.map((n) => {
          const [label, tone] = TYPES[n.type] || ['Aviso', 'slate'];
          return (
            <button key={n.id} onClick={() => open(n)} className={`flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 ${n.read_at ? 'opacity-60' : ''}`}>
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read_at ? 'bg-transparent' : 'bg-brand-500'}`} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><Chip tone={tone}>{label}</Chip><span className="text-sm font-medium">{n.title}</span></div>
                {n.body && <div className="mt-0.5 text-sm text-slate-500">{n.body}</div>}
              </div>
              <span className="shrink-0 text-xs text-slate-400">{fmtDateTime(n.created_at)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
