import { db, todayStr, getNumSetting, daysBetween, getSetting } from '../db.js';
import { TASK_SELECT, enrichTask } from './taskcalc.js';
import { notify, notifyCoordinators } from './notify.js';
import { MODULES, TASK_OPEN, moduleTitle } from '../modules.js';
import { listModule } from './processes.js';
import { createBackup } from './backup.js';

const OPEN = TASK_OPEN.map((s) => `'${s}'`).join(',');
const link = (mod, id) => `/processos/${mod.key}/${id}`;

// Executa as rotinas automáticas de alertas. Idempotente: cada alerta tem chave de deduplicação.
export function runAutomations() {
  const today = todayStr();
  let count = 0;
  const n = (...a) => { notify(...a); count++; };
  const nc = (...a) => { notifyCoordinators(...a); count++; };

  // Tarefas: vencimento próximo, vencendo hoje, atrasadas, sem atualização
  const tasks = db.prepare(`${TASK_SELECT} WHERE t.status IN (${OPEN})`).all().map((t) => enrichTask(t, today));
  for (const t of tasks) {
    const url = `/tarefas/${t.id}`;
    if (t.tracking_status === 'Próxima do vencimento' || t.tracking_status === 'Vence hoje')
      n(t.assignee_id, 'tarefa_vencendo', `${t.tracking_status}: ${t.code}`, `${t.title} — prazo ${t.due_date}`, url, `task-due-${t.id}-${t.due_date}-${t.tracking_status}`);
    if (t.is_late) {
      n(t.assignee_id, 'tarefa_atrasada', `Tarefa atrasada: ${t.code}`, `${t.title} — ${t.days_late} dia(s) de atraso`, url, `task-late-${t.id}-${t.due_date}`);
      nc('tarefa_atrasada', `Tarefa atrasada (${t.assignee_name || 'sem responsável'}): ${t.code}`, t.title, url, `task-late-coord-${t.id}-${t.due_date}`, t.assignee_id);
    }
    if (t.stale) nc('sem_atualizacao', `Tarefa sem atualização: ${t.code}`, `${t.assignee_name} — ${daysBetween(t.updated_at, today)} dias sem atualização`, url, `task-stale-${t.id}-${t.updated_at.slice(0, 10)}`);
  }

  // Processos
  for (const mod of Object.values(MODULES)) {
    const rows = listModule(mod, { flag: 'abertos' });
    for (const r of rows) {
      const owner = r[mod.ownerField];
      const title = moduleTitle(mod, r);
      const url = link(mod, r.id);
      for (const f of r.flags) {
        const key = `${mod.key}-${f.key}-${r.id}-${r[mod.dueField] || ''}-${f.key === 'sem_atualizacao' ? (r.last_update || '').slice(0, 10) : ''}`;
        if (mod.key === 'pedidos') {
          if (f.key === 'sem_atualizacao') { n(owner, 'pedido_sem_atualizacao', `Pedido sem atualização: ${title}`, f.label, url, key); nc('pedido_sem_atualizacao', `Pedido sem atualização: ${title}`, `${r.buyer_id_label} — ${f.label}`, url, 'c-' + key, owner); }
          if (f.key === 'vencendo') n(owner, 'entrega_proxima', `Entrega próxima: ${title}`, `${r.supplier_id_label || ''} — ${f.label}`, url, key);
          if (f.key === 'atrasado') { n(owner, 'entrega_atrasada', `Entrega em atraso: ${title}`, f.label, url, key); nc('entrega_atrasada', `Entrega em atraso: ${title}`, `${r.buyer_id_label} — ${f.label}`, url, 'c-' + key, owner); }
          if (f.key === 'followup') n(owner, 'followup', `Follow-up programado: ${title}`, r.supplier_id_label, url, `${key}-${r.next_followup}`);
        }
        if (mod.key === 'locacoes') {
          if (f.key === 'vencendo') n(owner, 'locacao_vencendo', `Locação próxima do vencimento: ${title}`, f.label, url, key);
          if (f.key === 'atrasado') { n(owner, 'locacao_atrasada', `Devolução atrasada: ${title}`, f.label, url, key); nc('locacao_atrasada', `Devolução atrasada: ${title}`, f.label, url, 'c-' + key, owner); }
          if (f.key === 'sem_atualizacao') n(owner, 'locacao_sem_atualizacao', `Locação sem atualização: ${title}`, f.label, url, key);
        }
        if (mod.key === 'servicos' && ['contrato_vencendo', 'contrato_vencido', 'atrasado'].includes(f.key))
          n(owner, 'contrato_vencendo', `${f.label}: ${title}`, r.supplier_id_label, url, key);
        if (mod.key === 'fretes' && ['atrasado', 'sem_atualizacao'].includes(f.key))
          n(owner, 'frete', `Frete — ${f.label}: ${title}`, `${r.origin || ''} → ${r.destination || ''}`, url, key);
        if (mod.key === 'fiscal' && ['nao_lancada', 'divergencia', 'cte_sem_frete', 'sem_pedido', 'sem_atualizacao'].includes(f.key)) {
          n(owner, 'documento_fiscal', `${f.label}: ${title}`, r.supplier_id_label, url, key);
          if (f.key === 'nao_lancada') nc('documento_fiscal', `NF recebida e não lançada: ${title}`, f.label, url, 'c-' + key, owner);
        }
      }
      // Locação: renovação necessária quando faltam poucos dias e status ainda "ativa"
      if (mod.key === 'locacoes' && r.status === 'Locação ativa' && r.expected_return && daysBetween(today, r.expected_return) <= getNumSetting('alert.rental_due_days', 7) && daysBetween(today, r.expected_return) >= 0)
        n(owner, 'locacao_renovacao', `Avaliar renovação/retirada: ${title}`, `Devolução prevista ${r.expected_return}`, url, `renov-${r.id}-${r.expected_return}`);
    }
  }

  // Backup diário automático
  const last = getSetting('backup.last_date', '');
  if (last !== today && process.env.AUTO_BACKUP !== '0') {
    createBackup().then(() => db.prepare("INSERT INTO settings(key,value) VALUES ('backup.last_date',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(today)).catch((e) => console.error('Backup falhou', e));
  }
  return { ok: true, checked_at: new Date().toISOString(), alerts_evaluated: count };
}

export function startScheduler() {
  const run = () => { try { runAutomations(); } catch (e) { console.error('Automação falhou', e); } };
  setTimeout(run, 3000);
  setInterval(run, 15 * 60 * 1000);
}
