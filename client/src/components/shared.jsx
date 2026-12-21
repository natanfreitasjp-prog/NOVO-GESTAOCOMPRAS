import { useRef, useState } from 'react';
import { Paperclip, Download, Trash2, Upload, History, CalendarClock } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { fmtDateTime, fmtDate, fmtSize } from '../lib/format';
import { Empty, useConfirm } from './ui';

export function Attachments({ entity, id, items = [], onChange, canEdit = true }) {
  const { toast, user, isCoord, meta } = useApp();
  const ref = useRef();
  const [busy, setBusy] = useState(false);
  const [confirm, confirmNode] = useConfirm();
  const upload = async (files) => {
    if (!files?.length) return;
    const fd = new FormData();
    for (const f of files) fd.append('files', f);
    setBusy(true);
    try { await api.post(`/api/attachments/${entity}/${id}`, fd); toast('Anexo enviado'); onChange?.(); }
    catch (e) { toast(e.message, 'error'); }
    finally { setBusy(false); if (ref.current) ref.current.value = ''; }
  };
  return (
    <div>
      {confirmNode}
      {canEdit && (
        <div className="mb-3 rounded-lg border-2 border-dashed border-slate-200 p-4 text-center text-sm text-slate-500 dark:border-slate-700"
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}>
          <input ref={ref} type="file" multiple hidden onChange={(e) => upload(e.target.files)} />
          <button className="btn-outline" disabled={busy} onClick={() => ref.current.click()}><Upload size={15} /> {busy ? 'Enviando…' : 'Anexar arquivos'}</button>
          <p className="mt-1 text-xs">ou arraste para cá · máx. {meta?.maxUploadMb} MB por arquivo</p>
        </div>
      )}
      {!items.length ? <Empty text="Nenhum anexo" icon={Paperclip} /> : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2 text-sm">
              <Paperclip size={15} className="text-slate-400" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{a.original_name}</div>
                <div className="text-xs text-slate-400">{fmtSize(a.size)} · {a.user_name} · {fmtDateTime(a.created_at)}</div>
              </div>
              <a className="btn-ghost btn-sm" href={`/api/attachments/${a.id}/download`} title="Baixar"><Download size={15} /></a>
              {(isCoord || a.user_id === user.id) && (
                <button className="btn-ghost btn-sm text-red-500" title="Remover" onClick={() => confirm(`Remover o anexo "${a.original_name}"?`, async () => {
                  try { await api.del(`/api/attachments/${a.id}`); onChange?.(); } catch (e) { toast(e.message, 'error'); }
                })}><Trash2 size={15} /></button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const ACTIONS = {
  criacao: 'criou', alteracao: 'alterou', comentario: 'comentou', anexo: 'anexou', anexo_removido: 'removeu anexo', transferencia: 'transferiu',
  vinculo: 'vinculou', vinculo_removido: 'removeu vínculo', solicitacao_prazo: 'solicitou alteração de prazo', prazo_aprovado: 'aprovou prazo',
  prazo_recusado: 'recusou prazo', exclusao: 'excluiu', followup: 'registrou follow-up', ocorrencia: 'registrou ocorrência',
  prorrogacao: 'registrou prorrogação', registro: 'registrou', medicao: 'registrou medição', login: 'entrou no sistema',
};

export function AuditList({ items = [], valueFormat }) {
  const { taskStatus } = useApp();
  const fmt = (field, v) => {
    if (v === null || v === undefined) return '—';
    if (valueFormat) return valueFormat(field, v);
    if (field === 'Status' && taskStatus(v)) return taskStatus(v).label;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return fmtDate(v);
    return v;
  };
  if (!items.length) return <Empty text="Sem histórico" icon={History} />;
  return (
    <ol className="relative ml-2 border-l border-slate-200 dark:border-slate-700">
      {items.map((h) => (
        <li key={h.id} className="mb-3 ml-4">
          <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-brand-500 dark:border-slate-900" />
          <div className="text-xs text-slate-400">{fmtDateTime(h.created_at)} · <b className="text-slate-600 dark:text-slate-300">{h.user_name || 'Sistema'}</b> {ACTIONS[h.action] || h.action}</div>
          {(h.field || h.new_value || h.old_value) && (
            <div className="text-sm">
              {h.field && <span className="font-medium">{h.field}: </span>}
              {h.old_value !== null && h.action === 'alteracao' && <><span className="text-slate-400 line-through">{fmt(h.field, h.old_value)}</span> → </>}
              <span>{fmt(h.field, h.new_value ?? h.old_value)}</span>
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

export function DateChanges({ items = [], labels = {} }) {
  if (!items.length) return <Empty text="Nenhuma alteração de prazo/previsão registrada" icon={CalendarClock} />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr><th className="th">Data</th><th className="th">Campo</th><th className="th">De</th><th className="th">Para</th><th className="th">Motivo</th><th className="th">Usuário</th></tr></thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((d) => (
            <tr key={d.id}>
              <td className="td whitespace-nowrap">{fmtDateTime(d.created_at)}</td>
              <td className="td">{labels[d.field] || d.field}</td>
              <td className="td">{fmtDate(d.old_value)}</td>
              <td className="td font-medium">{fmtDate(d.new_value)}</td>
              <td className="td">{d.reason || '—'}</td>
              <td className="td">{d.user_name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
