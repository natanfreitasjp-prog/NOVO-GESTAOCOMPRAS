import { Router } from 'express';
import { db, nowStr, todayStr, addDays } from '../db.js';
import { forbid, notFound, bad, requireCoord } from '../auth.js';
import { MODULES, moduleTitle, isClosed } from '../modules.js';
import { audit, auditDiff, recordDateChange, auditTrail, dateChanges } from '../services/audit.js';
import { notify, notifyCoordinators } from '../services/notify.js';
import { sendTable, sendRecordPdf, fmt } from '../services/export.js';
import { moduleSelect, enrichProcess, listModule, moduleSummary } from '../services/processes.js';

const r = Router();

function getMod(req) {
  const mod = MODULES[req.params.mod];
  if (!mod) notFound('Módulo inexistente');
  return mod;
}
function loadRow(mod, id) {
  const row = db.prepare(`${moduleSelect(mod)} WHERE x.id=?`).get(id);
  if (!row) notFound();
  return enrichProcess(mod, row);
}
function canEdit(req, mod, row) {
  return req.isCoord || row[mod.ownerField] === req.user.id || row.created_by === req.user.id;
}
const labelsOf = (mod) => Object.fromEntries(mod.fields.map((f) => [f.name, f.label]));
const link = (mod, id) => `/processos/${mod.key}/${id}`;

function clean(mod, body, partial) {
  const out = {};
  for (const f of mod.fields) {
    if (!(f.name in body)) continue;
    let v = body[f.name];
    if (v === '' || v === undefined) v = null;
    if (v !== null && ['money', 'number'].includes(f.type)) { v = Number(String(v).replace(',', '.')); if (!Number.isFinite(v)) bad(`${f.label}: valor inválido`); }
    if (v !== null && ['user', 'supplier', 'project', 'purchase_order', 'freight'].includes(f.type)) v = Number(v);
    if (v !== null && f.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(String(v))) bad(`${f.label}: data inválida`);
    if (v !== null && f.type === 'select' && !f.options.includes(v)) bad(`${f.label}: opção inválida`);
    if (v !== null && f.type === 'status' && !mod.statuses.some((s) => s.label === v)) bad('Status inválido');
    if (v !== null && f.pattern && !new RegExp(f.pattern).test(String(v))) bad(`${f.label}: formato inválido`);
    out[f.name] = v;
  }
  if (!partial) for (const f of mod.fields) if (f.required && !out[f.name]) bad(`Informe: ${f.label}`);
  if (partial) for (const f of mod.fields) if (f.required && f.name in out && !out[f.name]) bad(`Informe: ${f.label}`);
  return out;
}

// Regras automáticas por módulo quando o status muda
function applyStatusRules(mod, before, patch) {
  const st = patch[mod.statusField];
  if (!st || st === before?.[mod.statusField]) return;
  const today = todayStr();
  if (mod.key === 'pedidos') {
    if (st === 'Entregue') { patch.delivered_at = patch.delivered_at || before?.delivered_at || today; patch.delivery_status = 'Entregue'; }
    if (st === 'Entrega parcial') patch.delivery_status = 'Entrega parcial';
    if (st === 'Pedido emitido' && !before?.issued_at && !patch.issued_at) patch.issued_at = today;
    if (st === 'Aprovado') patch.approval_status = 'Aprovado';
    if (st === 'Aguardando aprovação') patch.approval_status = 'Em aprovação';
  }
  if (mod.key === 'locacoes' && st === 'Devolvido') patch.returned_at = patch.returned_at || before?.returned_at || today;
  if (mod.key === 'servicos') {
    if (['Contratação', 'Execução'].includes(st) && !before?.hired_at && !patch.hired_at) patch.hired_at = today;
    if (st === 'Aprovação') patch.approval_status = patch.approval_status || 'Em aprovação';
    if (st === 'Negociação' || st === 'Contratação') patch.approval_status = 'Aprovado';
  }
  if (mod.key === 'fretes' && st === 'Entrega realizada') patch.delivered_at = patch.delivered_at || before?.delivered_at || today;
  if (mod.key === 'fiscal') {
    if (st === 'Lançado no ERP') patch.erp_posted_at = patch.erp_posted_at || before?.erp_posted_at || today;
    if (st === 'Recebido' && !before?.received_at && !patch.received_at) patch.received_at = today;
  }
}

// Efeitos colaterais entre módulos (vínculo nota fiscal → pedido)
function crossEffects(mod, row, userId) {
  if (mod.key === 'fiscal' && row.purchase_order_id) {
    const po = db.prepare('SELECT * FROM purchase_orders WHERE id=?').get(row.purchase_order_id);
    if (po) {
      let inv = null;
      if (['Lançado no ERP', 'Finalizado'].includes(row.status)) inv = 'Lançada';
      else if (['Recebido', 'Em conferência', 'Aguardando lançamento', 'Divergência identificada', 'Aguardando correção'].includes(row.status)) inv = 'Recebida';
      if (inv && inv !== po.invoice_status) {
        db.prepare('UPDATE purchase_orders SET invoice_status=?, updated_at=? WHERE id=?').run(inv, nowStr(), po.id);
        audit('purchase_order', po.id, userId, 'alteracao', 'Status da nota fiscal', po.invoice_status, `${inv} (via ${row.doc_type} ${row.number})`);
      }
    }
  }
}

function immediateAlerts(mod, before, row, user) {
  const st = row[mod.statusField];
  if (before && st === before[mod.statusField]) return;
  if (mod.key === 'fretes' && st === 'Ocorrência') {
    notifyCoordinators('frete_ocorrencia', `Frete com ocorrência: ${row.number}`, `${row.origin || ''} → ${row.destination || ''}`, link(mod, row.id), `frete-oc-${row.id}-${row.updated_at}`);
    if (row.owner_id !== user.id) notify(row.owner_id, 'frete_ocorrencia', `Frete com ocorrência: ${row.number}`, null, link(mod, row.id));
  }
  if (mod.key === 'fiscal' && st === 'Divergência identificada') {
    notifyCoordinators('documento_fiscal', `Divergência fiscal: ${row.doc_type} ${row.number}`, row.notes, link(mod, row.id), `fiscal-div-${row.id}-${row.updated_at}`);
  }
}

r.get('/', (req, res) => res.json(Object.values(MODULES)));

r.get('/:mod', (req, res) => {
  const mod = getMod(req);
  const rows = listModule(mod, req.query);
  res.json({ rows, summary: moduleSummary(mod, rows) });
});

const REF_TYPES = ['user', 'supplier', 'project', 'purchase_order', 'freight'];
function displayValue(mod, f, row) {
  if (REF_TYPES.includes(f.type)) return row[`${f.name}_label`] || '';
  if (f.type === 'money') return fmt(row[f.name], 'money');
  if (f.type === 'date') return fmt(row[f.name], 'date');
  return row[f.name] == null ? '' : String(row[f.name]);
}

// Exportação da lista (com os filtros da tela) em PDF ou Excel
r.get('/:mod/export', async (req, res) => {
  const mod = getMod(req);
  const rows = listModule(mod, req.query);
  const all = req.query.cols === 'todas';
  const fields = mod.fields.filter((f) => f.type !== 'textarea' && (all || f.list || ['series', 'issued_at', 'erp_posted_at'].includes(f.name)));
  const columns = fields.map((f) => ({ key: f.name, label: f.label, type: f.type === 'money' ? 'money' : f.type === 'date' ? 'date' : undefined }))
    .concat([{ key: '_flags', label: 'Alertas' }]);
  const data = rows.map((x) => {
    const o = { _flags: x.flags.map((fl) => fl.label).join(', ') };
    for (const f of fields) o[f.name] = REF_TYPES.includes(f.type) ? x[`${f.name}_label`] : x[f.name];
    return o;
  });
  const filtros = [];
  if (req.query.status) filtros.push(`status ${req.query.status}`);
  if (req.query.flag) filtros.push(`filtro ${req.query.flag}`);
  if (req.query.q) filtros.push(`busca "${req.query.q}"`);
  const rep = { title: mod.label, subtitle: `${rows.length} registro(s)${filtros.length ? ' · ' + filtros.join(' · ') : ''} · posição em ${fmt(todayStr(), 'date')}`, columns, rows: data };
  audit('report', null, req.user.id, 'exportacao', mod.label, null, req.query.format);
  return sendTable(res, rep, req.query.format === 'xlsx' ? 'xlsx' : 'pdf', `${mod.key}-${todayStr()}`, req.user.name);
});

r.get('/:mod/options', (req, res) => {
  const mod = getMod(req);
  const rows = db.prepare(`SELECT * FROM ${mod.table} ORDER BY id DESC LIMIT 1000`).all();
  res.json(rows.map((x) => ({ id: x.id, label: moduleTitle(mod, x), supplier_id: x.supplier_id, project_id: x.project_id })));
});

r.get('/:mod/:id', (req, res) => {
  const mod = getMod(req);
  const row = loadRow(mod, req.params.id);
  const events = db.prepare(`SELECT e.*, u.name user_name, s.name supplier_name FROM process_events e LEFT JOIN users u ON u.id=e.user_id
    LEFT JOIN suppliers s ON s.id=e.supplier_id WHERE entity_type=? AND entity_id=? ORDER BY e.event_date DESC, e.id DESC`).all(mod.entity, row.id);
  const attachments = db.prepare(`SELECT a.*, u.name user_name FROM attachments a LEFT JOIN users u ON u.id=a.user_id
    WHERE entity_type=? AND entity_id=? ORDER BY a.id DESC`).all(mod.entity, row.id);
  const values = db.prepare(`SELECT v.*, u.name user_name FROM value_history v LEFT JOIN users u ON u.id=v.user_id
    WHERE entity_type=? AND entity_id=? ORDER BY v.id DESC`).all(mod.entity, row.id);
  const related = {};
  if (mod.key === 'pedidos') {
    related.fiscal = db.prepare("SELECT id, doc_type, number, status, value FROM fiscal_docs WHERE purchase_order_id=?").all(row.id);
    related.fretes = db.prepare("SELECT id, number, status, expected_delivery FROM freights WHERE purchase_order_id=?").all(row.id);
    related.tasks = db.prepare("SELECT id, code, title, status FROM tasks WHERE purchase_order_ref=?").all(row.number);
  }
  if (mod.key === 'fretes') related.fiscal = db.prepare("SELECT id, doc_type, number, status, value FROM fiscal_docs WHERE freight_id=?").all(row.id);
  res.json({ ...row, events, attachments, value_history: values, related, history: auditTrail(mod.entity, row.id), date_changes: dateChanges(mod.entity, row.id) });
});

// Ficha em PDF de um registro
r.get('/:mod/:id/pdf', (req, res) => {
  const mod = getMod(req);
  const row = loadRow(mod, req.params.id);
  const events = db.prepare(`SELECT e.*, u.name user_name FROM process_events e LEFT JOIN users u ON u.id=e.user_id
    WHERE entity_type=? AND entity_id=? ORDER BY e.event_date, e.id`).all(mod.entity, row.id)
    .map((e) => ({ ...e, label: mod.events.find((x) => x.kind === e.kind)?.label || e.kind }));
  const labels = Object.fromEntries(mod.fields.map((f) => [f.name, f.label]));
  const dcs = dateChanges(mod.entity, row.id).reverse().map((d) => ({ ...d, label: labels[d.field] || d.field }));
  const fields = mod.fields.map((f) => ({ label: f.label, value: displayValue(mod, f, row) }));
  if (row.flags.length) fields.push({ label: 'Alertas', value: row.flags.map((f) => f.label).join(', ') });
  audit(mod.entity, row.id, req.user.id, 'exportacao', 'PDF', null, null);
  sendRecordPdf(res, { title: `${mod.singular}: ${moduleTitle(mod, row)}`, subtitle: `Status: ${row[mod.statusField]}`, fields, events, dateChanges: dcs },
    `${mod.key}-${moduleTitle(mod, row).replace(/[^\w-]+/g, '_')}`, req.user.name);
});

r.post('/:mod', (req, res) => {
  const mod = getMod(req);
  const data = clean(mod, req.body || {}, false);
  if (!data[mod.ownerField]) data[mod.ownerField] = req.user.id;
  if (!req.isCoord && data[mod.ownerField] !== req.user.id) forbid('Colaboradores só podem cadastrar processos sob sua responsabilidade');
  if (!data[mod.statusField]) data[mod.statusField] = mod.statuses[0].label;
  applyStatusRules(mod, null, data);
  const today = todayStr();
  if (mod.key === 'pedidos') {
    data.requested_at = data.requested_at || today;
    data.original_expected_delivery = data.expected_delivery || null;
    const interval = Number(req.body.followup_interval_days || 0);
    if (req.body.create_followup_routine && interval > 0) {
      data.followup_interval_days = interval;
      data.next_followup = data.next_followup || addDays(today, interval);
    }
  }
  if (mod.key === 'locacoes') data.original_expected_return = data.expected_return || null;
  if (mod.key === 'servicos') { data.opened_at = data.opened_at || today; data.original_expected_hiring = data.expected_hiring || null; }
  if (mod.key === 'fretes') { data.requested_at = data.requested_at || today; data.original_expected_delivery = data.expected_delivery || null; }
  data.created_by = req.user.id;
  data.created_at = nowStr();
  data.updated_at = nowStr();
  const cols = Object.keys(data);
  const info = db.prepare(`INSERT INTO ${mod.table}(${cols.join(',')}) VALUES (${cols.map((c) => '@' + c).join(',')})`).run(data);
  const id = Number(info.lastInsertRowid);
  const row = loadRow(mod, id);
  audit(mod.entity, id, req.user.id, 'criacao', null, null, moduleTitle(mod, row));
  if (row[mod.ownerField] !== req.user.id) notify(row[mod.ownerField], 'processo_atribuido', `${mod.singular} atribuído a você`, moduleTitle(mod, row), link(mod, id));
  crossEffects(mod, row, req.user.id);
  immediateAlerts(mod, null, row, req.user);
  res.status(201).json(row);
});

r.put('/:mod/:id', (req, res) => {
  const mod = getMod(req);
  const before = loadRow(mod, req.params.id);
  if (!canEdit(req, mod, before)) forbid('Você só pode atualizar processos sob sua responsabilidade');
  const patch = clean(mod, req.body || {}, true);
  if (mod.ownerField in patch && patch[mod.ownerField] !== before[mod.ownerField] && !req.isCoord) forbid('Apenas o coordenador pode redistribuir o responsável');
  if (mod.key === 'pedidos' && 'followup_interval_days' in req.body) patch.followup_interval_days = Number(req.body.followup_interval_days) || null;
  // Datas acompanhadas exigem motivo quando alteradas (histórico de previsões)
  const reason = req.body._reason;
  const tracked = mod.fields.filter((f) => f.tracked && f.name in patch && (patch[f.name] || null) !== (before[f.name] || null));
  if (tracked.some((f) => before[f.name]) && !reason?.trim()) bad(`Informe o motivo da alteração de ${tracked.map((f) => f.label.toLowerCase()).join(', ')}`);
  const valueField = mod.fields.find((f) => f.valueTracked && f.name in patch && Number(patch[f.name] || 0) !== Number(before[f.name] || 0));
  applyStatusRules(mod, before, patch);
  for (const k of Object.keys(patch)) if (String(patch[k] ?? '') === String(before[k] ?? '')) delete patch[k];
  if (!Object.keys(patch).length) return res.json(before);
  patch.updated_at = nowStr();
  db.prepare(`UPDATE ${mod.table} SET ${Object.keys(patch).map((k) => `${k}=@${k}`).join(',')} WHERE id=@id`).run({ ...patch, id: before.id });
  auditDiff(mod.entity, before.id, req.user.id, before, patch, labelsOf(mod));
  for (const f of tracked) {
    recordDateChange(mod.entity, before.id, f.name, before[f.name], patch[f.name], reason || 'Definição inicial', req.user.id);
    const origCol = `original_${f.name}`;
    if (mod.fields.length && before[origCol] === null && before[f.name] === null) {
      try { db.prepare(`UPDATE ${mod.table} SET ${origCol}=? WHERE id=?`).run(patch[f.name], before.id); } catch { /* coluna inexistente */ }
    }
  }
  if (valueField) {
    db.prepare('INSERT INTO value_history(entity_type,entity_id,old_value,new_value,reason,user_id,created_at) VALUES (?,?,?,?,?,?,?)')
      .run(mod.entity, before.id, before[valueField.name], patch[valueField.name], reason || null, req.user.id, nowStr());
  }
  const row = loadRow(mod, before.id);
  if (mod.ownerField in patch) notify(row[mod.ownerField], 'processo_atribuido', `${mod.singular} atribuído a você`, moduleTitle(mod, row), link(mod, row.id));
  crossEffects(mod, row, req.user.id);
  immediateAlerts(mod, before, row, req.user);
  res.json(row);
});

r.delete('/:mod/:id', requireCoord, (req, res) => {
  const mod = getMod(req);
  const row = loadRow(mod, req.params.id);
  db.prepare(`DELETE FROM ${mod.table} WHERE id=?`).run(row.id);
  db.prepare('DELETE FROM process_events WHERE entity_type=? AND entity_id=?').run(mod.entity, row.id);
  audit(mod.entity, row.id, req.user.id, 'exclusao', null, moduleTitle(mod, row), null);
  res.json({ ok: true });
});

// Follow-ups, ocorrências, prorrogações, medições
r.post('/:mod/:id/events', (req, res) => {
  const mod = getMod(req);
  const row = loadRow(mod, req.params.id);
  if (!canEdit(req, mod, row)) forbid('Somente o responsável pelo processo ou o coordenador pode registrar acompanhamentos');
  const b = req.body || {};
  const def = mod.events.find((e) => e.kind === b.kind) || mod.events[0];
  if (!b.info?.trim()) bad('Descreva a informação recebida / registro');
  const eventDate = b.event_date || todayStr();
  db.prepare(`INSERT INTO process_events(entity_type,entity_id,kind,event_date,contact_name,supplier_id,info,new_forecast,next_date,value,notes,user_id,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(mod.entity, row.id, def.kind, eventDate, b.contact_name || null, b.supplier_id || row.supplier_id || row.carrier_id || null,
    b.info.trim(), b.new_forecast || null, b.next_date || null, b.value ? Number(b.value) : null, b.notes || null, req.user.id, nowStr());
  const patch = { updated_at: nowStr() };
  if (def.forecastField && b.new_forecast && b.new_forecast !== row[def.forecastField]) {
    patch[def.forecastField] = b.new_forecast;
    recordDateChange(mod.entity, row.id, def.forecastField, row[def.forecastField], b.new_forecast, `${def.label}: ${b.info.trim()}`, req.user.id);
    audit(mod.entity, row.id, req.user.id, 'alteracao', mod.fields.find((f) => f.name === def.forecastField)?.label, row[def.forecastField], b.new_forecast);
    if (mod.key === 'locacoes' && ['Aguardando renovação'].includes(row.status)) patch.status = 'Locação ativa';
  }
  if (mod.key === 'pedidos') {
    const next = b.next_date || (row.followup_interval_days ? addDays(eventDate, row.followup_interval_days) : null);
    if (next !== row.next_followup) patch.next_followup = next;
  }
  if (mod.key === 'fretes' && def.kind === 'ocorrencia' && row.status !== 'Ocorrência') patch.status = 'Ocorrência';
  db.prepare(`UPDATE ${mod.table} SET ${Object.keys(patch).map((k) => `${k}=@${k}`).join(',')} WHERE id=@id`).run({ ...patch, id: row.id });
  audit(mod.entity, row.id, req.user.id, def.kind, def.label, null, b.info.trim().slice(0, 200));
  const after = loadRow(mod, row.id);
  immediateAlerts(mod, row, after, req.user);
  res.status(201).json(after);
});

// Sugestão de pedidos compatíveis para vincular a nota fiscal
r.get('/fiscal/suggest/po', (req, res) => {
  const { supplier_id, value } = req.query;
  const rows = db.prepare(`SELECT id, number, total_value, status, invoice_status FROM purchase_orders
    WHERE (? IS NULL OR supplier_id=?) AND status NOT IN ('Cancelado') ORDER BY (invoice_status='Não lançada') DESC, id DESC LIMIT 20`)
    .all(supplier_id || null, supplier_id || null);
  if (value) rows.sort((a, b) => Math.abs((a.total_value || 0) - value) - Math.abs((b.total_value || 0) - value));
  res.json(rows);
});

export default r;
