import { db, todayStr, daysBetween, getNumSetting, addDays } from '../db.js';
import { MODULES, isClosed } from '../modules.js';

export function moduleSelect(mod) {
  const joins = [];
  const cols = ['x.*'];
  for (const f of mod.fields) {
    if (f.type === 'user') { joins.push(`LEFT JOIN users u_${f.name} ON u_${f.name}.id=x.${f.name}`); cols.push(`u_${f.name}.name ${f.name}_label`); }
    if (f.type === 'supplier') { joins.push(`LEFT JOIN suppliers s_${f.name} ON s_${f.name}.id=x.${f.name}`); cols.push(`s_${f.name}.name ${f.name}_label`); }
    if (f.type === 'project') { joins.push(`LEFT JOIN projects p_${f.name} ON p_${f.name}.id=x.${f.name}`); cols.push(`p_${f.name}.name ${f.name}_label`); }
    if (f.type === 'purchase_order') { joins.push(`LEFT JOIN purchase_orders po_${f.name} ON po_${f.name}.id=x.${f.name}`); cols.push(`po_${f.name}.number ${f.name}_label`); }
    if (f.type === 'freight') { joins.push(`LEFT JOIN freights fr_${f.name} ON fr_${f.name}.id=x.${f.name}`); cols.push(`fr_${f.name}.number ${f.name}_label`); }
  }
  cols.push(`(SELECT MAX(created_at) FROM process_events e WHERE e.entity_type='${mod.entity}' AND e.entity_id=x.id) last_event_at`);
  cols.push(`(SELECT COUNT(*) FROM attachments a WHERE a.entity_type='${mod.entity}' AND a.entity_id=x.id) attachments_count`);
  return `SELECT ${cols.join(', ')} FROM ${mod.table} x ${joins.join(' ')}`;
}

// Sinalizações automáticas (atraso, sem atualização, vencimento próximo) por módulo
export function enrichProcess(mod, row, today = todayStr()) {
  const status = row[mod.statusField];
  const closed = isClosed(mod, status);
  const flags = [];
  const lastUpdate = [row.updated_at, row.last_event_at].filter(Boolean).sort().pop();
  row.last_update = lastUpdate;
  row.days_without_update = lastUpdate ? daysBetween(lastUpdate, today) : null;
  const due = mod.dueField ? row[mod.dueField] : null;
  const done = mod.doneField ? row[mod.doneField] : null;
  if (!closed) {
    if (due && !done && due < today) flags.push({ key: 'atrasado', label: `Atrasado ${daysBetween(due, today)}d`, tone: 'red' });
    else if (due && !done) {
      const lead = { pedidos: 'alert.po_delivery_days', locacoes: 'alert.rental_due_days', servicos: 'alert.task_due_days', fretes: 'alert.po_delivery_days' }[mod.key];
      const d = daysBetween(today, due);
      if (d <= getNumSetting(lead, 3)) flags.push({ key: 'vencendo', label: d === 0 ? 'Vence hoje' : `Vence em ${d}d`, tone: 'amber' });
    }
    const staleKey = { pedidos: 'alert.po_stale_days', locacoes: 'alert.rental_stale_days', servicos: 'alert.task_stale_days', fretes: 'alert.freight_stale_days', fiscal: 'alert.doc_stale_days' }[mod.key];
    if (row.days_without_update !== null && row.days_without_update >= getNumSetting(staleKey, 7)) flags.push({ key: 'sem_atualizacao', label: `Sem atualização ${row.days_without_update}d`, tone: 'slate' });
  }
  if (mod.key === 'pedidos' && !closed && row.next_followup && row.next_followup <= today) flags.push({ key: 'followup', label: row.next_followup < today ? 'Follow-up vencido' : 'Follow-up hoje', tone: 'blue' });
  if (mod.key === 'servicos' && row.contract_end && !closed) {
    const d = daysBetween(today, row.contract_end);
    if (d < 0) flags.push({ key: 'contrato_vencido', label: 'Contrato vencido', tone: 'red' });
    else if (d <= getNumSetting('alert.service_contract_days', 15)) flags.push({ key: 'contrato_vencendo', label: `Contrato vence em ${d}d`, tone: 'amber' });
  }
  if (mod.key === 'fretes' && status === 'Ocorrência') flags.push({ key: 'ocorrencia', label: 'Ocorrência', tone: 'red' });
  if (mod.key === 'fiscal') {
    const pendingPost = ['Recebido', 'Em conferência', 'Aguardando lançamento'].includes(status);
    if (pendingPost && row.received_at && daysBetween(row.received_at, today) >= getNumSetting('alert.fiscal_pending_days', 3))
      flags.push({ key: 'nao_lancada', label: `Recebida e não lançada ${daysBetween(row.received_at, today)}d`, tone: 'red' });
    if (status === 'Em conferência' || status === 'Recebido') flags.push({ key: 'conferencia', label: 'Pendente de conferência', tone: 'amber' });
    if (status === 'Divergência identificada' || status === 'Aguardando correção') flags.push({ key: 'divergencia', label: 'Divergência fiscal', tone: 'red' });
    if (row.doc_type === 'CT-e' && !row.freight_id) flags.push({ key: 'cte_sem_frete', label: 'CT-e sem frete', tone: 'amber' });
    if (['NF-e', 'NF de entrada', 'DANFE', 'NFS-e', 'NF de serviço'].includes(row.doc_type) && !row.purchase_order_id) flags.push({ key: 'sem_pedido', label: 'Sem pedido vinculado', tone: 'amber' });
  }
  row.flags = flags;
  row.closed = closed;
  return row;
}

export function monthlyRentalValue(r) {
  const v = Number(r.value || 0) * Number(r.quantity || 1);
  if (r.value_period === 'Diário') return v * 30;
  if (r.value_period === 'Semanal') return v * (30 / 7);
  return v;
}

export function moduleSummary(mod, rows) {
  const out = { total: rows.length, abertos: rows.filter((r) => !r.closed).length };
  const count = (k) => rows.filter((r) => r.flags.some((f) => f.key === k)).length;
  out.atrasados = count('atrasado');
  out.sem_atualizacao = count('sem_atualizacao');
  out.vencendo = count('vencendo');
  if (mod.key === 'pedidos') {
    out.followups_hoje = count('followup');
    out.valor_aberto = rows.filter((r) => !r.closed).reduce((a, r) => a + (r.total_value || 0), 0);
  }
  if (mod.key === 'locacoes') {
    const active = rows.filter((r) => mod.statuses.find((s) => s.label === r.status)?.active);
    out.ativas = active.length;
    out.equipamentos_ativos = active.reduce((a, r) => a + (r.quantity || 1), 0);
    out.valor_mensal = active.reduce((a, r) => a + monthlyRentalValue(r), 0);
  }
  if (mod.key === 'servicos') {
    out.em_execucao = rows.filter((r) => ['Execução', 'Medição'].includes(r.stage)).length;
    out.aguardando_contratacao = rows.filter((r) => !r.closed && !r.hired_at && !['Execução', 'Medição'].includes(r.stage)).length;
    out.contratos_vencendo = count('contrato_vencendo') + count('contrato_vencido');
  }
  if (mod.key === 'fretes') {
    out.em_andamento = rows.filter((r) => !r.closed).length;
    out.ocorrencias = count('ocorrencia');
  }
  if (mod.key === 'fiscal') {
    out.pendentes = rows.filter((r) => !r.closed).length;
    out.nao_lancadas = count('nao_lancada');
    out.divergencias = count('divergencia');
    out.sem_pedido = count('sem_pedido');
    out.cte_sem_frete = count('cte_sem_frete');
    const posted = rows.filter((r) => r.received_at && r.erp_posted_at);
    out.tempo_medio_lancamento = posted.length ? +(posted.reduce((a, r) => a + daysBetween(r.received_at, r.erp_posted_at), 0) / posted.length).toFixed(1) : null;
  }
  return out;
}

export function listModule(mod, filters = {}) {
  const where = ['1=1'];
  const args = [];
  for (const k of ['project_id', 'supplier_id', 'carrier_id', 'purchase_order_id']) {
    if (filters[k] && mod.fields.some((f) => f.name === k)) { where.push(`x.${k}=?`); args.push(filters[k]); }
  }
  if (filters.owner_id) { where.push(`x.${mod.ownerField}=?`); args.push(filters.owner_id); }
  if (filters.status) { where.push(`x.${mod.statusField}=?`); args.push(filters.status); }
  if (filters.from) { where.push('date(x.created_at)>=?'); args.push(filters.from); }
  if (filters.to) { where.push('date(x.created_at)<=?'); args.push(filters.to); }
  if (filters.q) {
    const textFields = mod.fields.filter((f) => ['text', 'textarea'].includes(f.type)).map((f) => `x.${f.name} LIKE ?`);
    where.push(`(${textFields.join(' OR ')})`);
    textFields.forEach(() => args.push(`%${filters.q}%`));
  }
  const today = todayStr();
  let rows = db.prepare(`${moduleSelect(mod)} WHERE ${where.join(' AND ')} ORDER BY x.id DESC LIMIT 5000`).all(...args).map((r) => enrichProcess(mod, r, today));
  if (filters.flag === 'abertos') rows = rows.filter((r) => !r.closed);
  else if (filters.flag) rows = rows.filter((r) => r.flags.some((f) => f.key === filters.flag));
  return rows;
}

export const allModules = () => Object.values(MODULES);
export { addDays };
