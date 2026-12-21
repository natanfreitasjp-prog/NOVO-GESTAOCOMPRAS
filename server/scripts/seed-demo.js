// Cria o AMBIENTE DE DEMONSTRAÇÃO em data/demo.db (separado do banco de produção).
// Todos os registros são fictícios e a interface exibe uma faixa de identificação.
import fs from 'node:fs';
import path from 'node:path';
process.env.APP_ENV = 'demo';
const { DB_FILE } = await import('../config.js');
for (const f of [DB_FILE, DB_FILE + '-wal', DB_FILE + '-shm']) fs.rmSync(f, { force: true });
const { db, nowStr, todayStr, addDays } = await import('../db.js');
const bcrypt = (await import('bcryptjs')).default;

let seed = 42;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const today = todayStr();
const dt = (d, h = int(8, 17)) => `${d} ${String(h).padStart(2, '0')}:${String(int(0, 59)).padStart(2, '0')}:00`;

const hash = bcrypt.hashSync('demo1234', 10);
const usersData = [
  ['Coordenação Demo', 'coordenador@demo.local', 'coordenador', 'Coordenador de Compras', '#6366f1'],
  ['Ana Comprador (demo)', 'ana@demo.local', 'colaborador', 'Compradora Sênior', '#0ea5e9'],
  ['Bruno Comprador (demo)', 'bruno@demo.local', 'colaborador', 'Comprador', '#14b8a6'],
  ['Carla Suprimentos (demo)', 'carla@demo.local', 'colaborador', 'Analista de Suprimentos', '#f59e0b'],
  ['Diego Fiscal (demo)', 'diego@demo.local', 'colaborador', 'Assistente Fiscal', '#ec4899'],
];
const insUser = db.prepare('INSERT INTO users(name,email,password_hash,role,cargo,departamento,avatar_color,created_at) VALUES (?,?,?,?,?,?,?,?)');
const users = usersData.map((u) => Number(insUser.run(u[0], u[1], hash, u[2], u[3], 'Compras e Suprimentos', u[4], nowStr()).lastInsertRowid));
const buyers = users.slice(1);

const projects = [
  ['OB-101', 'Obra Subestação Norte (demo)', 'Cliente Energia Demo'], ['OB-102', 'Ampliação Fábrica Sul (demo)', 'Cliente Industrial Demo'],
  ['OB-103', 'Edifício Corporativo Centro (demo)', 'Cliente Imobiliário Demo'], ['OB-104', 'Manutenção Planta Leste (demo)', 'Cliente Química Demo'],
].map((p) => Number(db.prepare('INSERT INTO projects(code,name,client,manager_id,status,created_at) VALUES (?,?,?,?,?,?)').run(p[0], p[1], p[2], users[0], 'Ativo', nowStr()).lastInsertRowid));
for (const p of projects) for (const u of buyers) if (rnd() > 0.35) db.prepare('INSERT OR IGNORE INTO project_members VALUES (?,?)').run(p, u);

const sup = [
  ['Aço Forte Distribuidora (demo)', 'Fornecedor'], ['Elétrica Brasil Materiais (demo)', 'Fornecedor'], ['Cimentos União (demo)', 'Fornecedor'],
  ['Locamaq Equipamentos (demo)', 'Fornecedor'], ['Guindastes Rápidos (demo)', 'Fornecedor'], ['TecServ Engenharia (demo)', 'Fornecedor'],
  ['Transportes Via Sul (demo)', 'Transportadora'], ['Rodo Express Cargas (demo)', 'Transportadora'], ['Hidráulica Total (demo)', 'Fornecedor'],
].map((s, i) => Number(db.prepare('INSERT INTO suppliers(name,cnpj,kind,contact,phone,created_at) VALUES (?,?,?,?,?,?)')
  .run(s[0], `00.000.00${i}/0001-0${i}`, s[1], 'Contato comercial', '(00) 0000-0000', nowStr()).lastInsertRowid));
const vendors = sup.filter((_, i) => ![6, 7].includes(i));
const carriers = [sup[6], sup[7]];
const cats = db.prepare('SELECT id, name FROM categories').all();

// Tarefas
const titles = ['Cotar vergalhões CA-50', 'Emitir pedido de cabos elétricos', 'Follow-up entrega de cimento', 'Analisar propostas de andaimes',
  'Negociar prazo com fornecedor de tubos', 'Conferir NF de materiais elétricos', 'Contratar guindaste para içamento', 'Cotar frete para obra',
  'Solicitar proposta de EPI', 'Renovar locação de gerador', 'Equalizar propostas de serviço de pintura', 'Cobrar entrega atrasada de válvulas',
  'Cadastrar fornecedor novo', 'Revisar contrato de manutenção', 'Programar coleta de material', 'Validar medição de serviço'];
const statuses = ['a_fazer', 'em_andamento', 'aguardando_fornecedor', 'aguardando_aprovacao', 'aguardando_terceiros', 'em_validacao', 'concluido', 'concluido', 'concluido', 'cancelado'];
const insTask = db.prepare(`INSERT INTO tasks(title,description,assignee_id,creator_id,opened_at,due_date,original_due_date,started_at,completed_at,status,priority,category_id,project_id,supplier_id,progress,updated_at)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
const insAudit = db.prepare('INSERT INTO audit_log(entity_type,entity_id,user_id,action,field,old_value,new_value,created_at) VALUES (?,?,?,?,?,?,?,?)');
for (let i = 0; i < 140; i++) {
  const opened = addDays(today, -int(0, 170));
  let status = pick(statuses);
  let due = addDays(opened, int(2, 25));
  if (!['concluido', 'cancelado'].includes(status) && rnd() > 0.3) due = addDays(today, int(-2, 15));
  if (opened > addDays(today, -5) && status === 'concluido' && rnd() > 0.5) status = 'em_andamento';
  const assignee = pick(buyers);
  let completed = null;
  if (status === 'concluido') { const c = addDays(due, int(-6, 4)); completed = dt(c < opened ? opened : c > today ? today : c); }
  const started = status !== 'a_fazer' ? dt(addDays(opened, int(0, 2)) > today ? today : addDays(opened, int(0, 2))) : null;
  const cat = pick(cats);
  const updated = completed || dt(addDays(today, -int(0, 9)) < opened ? opened : addDays(today, -int(0, 9)));
  const id = Number(insTask.run(pick(titles), 'Registro de demonstração.', assignee, rnd() > 0.5 ? users[0] : assignee, dt(opened), due, due, started, completed,
    status, pick(['baixa', 'media', 'media', 'alta', 'urgente']), cat.id, pick(projects), pick(vendors), status === 'concluido' ? 100 : int(0, 80), updated).lastInsertRowid);
  db.prepare('UPDATE tasks SET code=? WHERE id=?').run(`TAR-${String(id).padStart(5, '0')}`, id);
  insAudit.run('task', id, users[0], 'criacao', null, null, 'Demonstração', dt(opened));
  if (status !== 'a_fazer') insAudit.run('task', id, assignee, 'alteracao', 'Status', 'a_fazer', status, started || dt(opened));
}

// Pedidos de compras
const poStatuses = ['Em cotação', 'Aguardando aprovação', 'Aprovado', 'Pedido emitido', 'Aguardando fornecedor', 'Em produção', 'Aguardando faturamento', 'Em transporte', 'Entrega parcial', 'Entregue', 'Entregue', 'Cancelado'];
const insPO = db.prepare(`INSERT INTO purchase_orders(number,project_id,buyer_id,supplier_id,description,requested_at,issued_at,total_value,expected_delivery,original_expected_delivery,delivered_at,status,approval_status,delivery_status,invoice_status,next_followup,followup_interval_days,created_by,created_at,updated_at)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
const poIds = [];
for (let i = 0; i < 40; i++) {
  const req = addDays(today, -int(3, 120));
  const status = pick(poStatuses);
  const issued = ['Em cotação', 'Aguardando aprovação', 'Aprovado'].includes(status) ? null : addDays(req, int(1, 6));
  const exp = addDays(req, int(10, 50));
  const delivered = status === 'Entregue' ? addDays(exp, int(-5, 6)) : null;
  const buyer = pick(buyers);
  const closed = ['Entregue', 'Cancelado'].includes(status);
  const upd = dt(addDays(today, -int(0, 14)) < req ? req : addDays(today, -int(0, 14)));
  const id = Number(insPO.run(`PC-${2026}${String(1000 + i)}`, pick(projects), buyer, pick(vendors), 'Materiais diversos (demonstração)', req, issued, int(2, 250) * 1000,
    exp, exp, delivered, status, issued ? 'Aprovado' : status === 'Aguardando aprovação' ? 'Em aprovação' : 'Pendente', delivered ? 'Entregue' : status === 'Entrega parcial' ? 'Entrega parcial' : 'Não entregue',
    delivered ? pick(['Recebida', 'Lançada']) : 'Não lançada', closed ? null : addDays(today, int(-3, 6)), closed ? null : 7, buyer, dt(req), upd).lastInsertRowid);
  poIds.push(id);
  for (let k = 0; k < int(0, 3); k++) {
    const d = addDays(req, int(1, 30));
    if (d > today) continue;
    db.prepare(`INSERT INTO process_events(entity_type,entity_id,kind,event_date,contact_name,info,next_date,user_id,created_at) VALUES ('purchase_order',?,'followup',?,?,?,?,?,?)`)
      .run(id, d, 'Contato comercial', pick(['Fornecedor confirmou prazo', 'Material em produção', 'Aguardando faturamento', 'Previsão mantida']), addDays(d, 7), buyer, dt(d));
  }
  if (rnd() > 0.7 && !closed) {
    const nexp = addDays(exp, int(3, 12));
    db.prepare('UPDATE purchase_orders SET expected_delivery=? WHERE id=?').run(nexp, id);
    db.prepare('INSERT INTO date_changes(entity_type,entity_id,field,old_value,new_value,reason,user_id,created_at) VALUES (?,?,?,?,?,?,?,?)')
      .run('purchase_order', id, 'expected_delivery', exp, nexp, 'Follow-up: fornecedor informou atraso na produção', buyer, upd);
  }
}

// Locações
const equipments = ['Gerador 150 kVA', 'Plataforma elevatória', 'Retroescavadeira', 'Container escritório', 'Compressor de ar', 'Andaime fachadeiro', 'Caminhão munck', 'Rolo compactador'];
const rentStatuses = ['Solicitação de locação', 'Aguardando aprovação', 'Contratação em andamento', 'Locação ativa', 'Locação ativa', 'Locação ativa', 'Aguardando renovação', 'Aguardando retirada', 'Devolvido', 'Encerrado'];
for (let i = 0; i < 18; i++) {
  const start = addDays(today, -int(5, 120));
  const exp = addDays(start, int(20, 150));
  const status = pick(rentStatuses);
  const owner = pick(buyers);
  db.prepare(`INSERT INTO rentals(contract_number,equipment,supplier_id,project_id,owner_id,start_date,expected_return,original_expected_return,returned_at,value,value_period,billing_period,quantity,status,created_by,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(`LOC-${300 + i}`, pick(equipments), pick([sup[3], sup[4]]), pick(projects), owner, start, exp, exp,
    ['Devolvido', 'Encerrado'].includes(status) ? addDays(exp, int(-3, 3)) : null, pick([350, 480, 900, 1200]) * (rnd() > 0.5 ? 10 : 1), rnd() > 0.5 ? 'Mensal' : 'Diário', 'Mensal', int(1, 3), status, owner, dt(start), dt(addDays(today, -int(0, 20)))
  );
}

// Serviços
const servicesList = ['Pintura industrial', 'Sondagem de solo', 'Montagem de estrutura metálica', 'Instalação elétrica', 'Topografia', 'Manutenção de climatização', 'Limpeza pós-obra'];
const stages = ['Solicitação recebida', 'Prospecção de fornecedores', 'Recebimento de propostas', 'Equalização comercial', 'Aprovação', 'Negociação', 'Contratação', 'Execução', 'Medição', 'Encerramento'];
for (let i = 0; i < 14; i++) {
  const opened = addDays(today, -int(5, 90));
  const stage = pick(stages);
  const hired = stages.indexOf(stage) >= 6 ? addDays(opened, int(5, 25)) : null;
  const owner = pick(buyers);
  db.prepare(`INSERT INTO services(service,supplier_id,project_id,owner_id,opened_at,expected_hiring,original_expected_hiring,hired_at,value,approval_status,execution_deadline,contract_end,required_docs,stage,created_by,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(pick(servicesList), hired ? sup[5] : null, pick(projects), owner, opened, addDays(opened, int(10, 40)), addDays(opened, 25), hired,
    hired ? int(15, 300) * 1000 : null, hired ? 'Aprovado' : 'Pendente', hired ? addDays(hired, int(20, 90)) : null, hired ? addDays(today, int(-5, 60)) : null,
    'Contrato social, CND, ART, PCMSO/PGR', stage, owner, dt(opened), dt(addDays(today, -int(0, 15))));
}

// Fretes
const frStatuses = ['Solicitado', 'Aguardando cotação', 'Aguardando aprovação', 'Frete contratado', 'Aguardando coleta', 'Coletado', 'Em trânsito', 'Entrega realizada', 'Entrega realizada', 'Ocorrência'];
const frIds = [];
for (let i = 0; i < 16; i++) {
  const req = addDays(today, -int(1, 60));
  const status = pick(frStatuses);
  const exp = addDays(req, int(3, 15));
  const owner = pick(buyers);
  frIds.push(Number(db.prepare(`INSERT INTO freights(number,carrier_id,origin,destination,project_id,material,owner_id,requested_at,expected_pickup,expected_delivery,original_expected_delivery,delivered_at,value,invoice_number,cte_number,tracking_code,purchase_order_id,status,created_by,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(`FR-${500 + i}`, pick(carriers), pick(['São Paulo/SP', 'Curitiba/PR', 'Belo Horizonte/MG']), pick(['Obra Norte', 'Fábrica Sul', 'Centro']), pick(projects),
    pick(['Estrutura metálica', 'Cabos e eletrodutos', 'Tubulação', 'Equipamentos']), owner, req, addDays(req, int(1, 4)), exp, exp, status === 'Entrega realizada' ? addDays(exp, int(-1, 3)) : null,
    int(8, 60) * 100, `NF ${int(1000, 9999)}`, rnd() > 0.4 ? String(int(10000, 99999)) : null, rnd() > 0.5 ? `BR${int(100000, 999999)}` : null, pick(poIds), status, owner, dt(req), dt(addDays(today, -int(0, 8)))).lastInsertRowid));
}

// Documentos fiscais
const fsStatuses = ['Aguardando emissão', 'Emitido', 'Aguardando recebimento', 'Recebido', 'Em conferência', 'Divergência identificada', 'Aguardando correção', 'Aguardando lançamento', 'Lançado no ERP', 'Lançado no ERP', 'Finalizado'];
for (let i = 0; i < 30; i++) {
  const type = pick(['NF-e', 'NF-e', 'NFS-e', 'CT-e', 'NF de entrada']);
  const status = pick(fsStatuses);
  const issued = addDays(today, -int(1, 60));
  const received = ['Aguardando emissão', 'Emitido', 'Aguardando recebimento'].includes(status) ? null : addDays(issued, int(0, 5));
  const posted = ['Lançado no ERP', 'Finalizado'].includes(status) ? addDays(received, int(0, 8)) : null;
  db.prepare(`INSERT INTO fiscal_docs(doc_type,number,series,supplier_id,cnpj,value,issued_at,received_at,purchase_order_id,freight_id,project_id,owner_id,status,erp_posted_at,created_by,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(type, String(int(10000, 99999)), '1', type === 'CT-e' ? pick(carriers) : pick(vendors), '00.000.000/0001-00', int(5, 200) * 100,
    issued, received, type === 'CT-e' || rnd() > 0.8 ? null : pick(poIds), type === 'CT-e' && rnd() > 0.4 ? pick(frIds) : null, pick(projects), users[4], status, posted, users[4], dt(issued), dt(addDays(today, -int(0, 10))));
}

// Diário de bordo e agenda
for (const u of buyers) {
  for (let d = 1; d <= 10; d++) {
    const date = addDays(today, -d);
    if ([0, 6].includes(new Date(date + 'T12:00:00').getDay())) continue;
    db.prepare(`INSERT INTO diary_entries(user_id,date,realizado,pendentes,motivo_nao_conclusao,problemas,proximas_providencias,closed_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)`)
      .run(u, date, 'Follow-ups com fornecedores e análise de propostas (demonstração).', 'Aguardando retorno de propostas.', pick([null, 'Fornecedor não retornou', 'Aguardando aprovação da diretoria']),
        pick([null, 'Atraso na produção informado pelo fornecedor']), 'Cobrar retorno e atualizar previsões.', dt(date, 18), dt(date, 18));
  }
  const kinds = ['Ligação para fornecedor', 'Solicitação de proposta', 'Follow-up de pedido', 'Cobrança de entrega', 'Conferência de documentos'];
  for (let k = 0; k < 6; k++) db.prepare('INSERT INTO planned_activities(user_id,date,time,kind,description,supplier_id,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(u, addDays(today, int(0, 4)), `${String(int(8, 17)).padStart(2, '0')}:00`, pick(kinds), 'Atividade programada de demonstração', pick(vendors), nowStr());
}
db.prepare('INSERT INTO appointments(title,start_at,end_at,location,user_id,created_by,created_at) VALUES (?,?,?,?,?,?,?)')
  .run('Reunião semanal de compras (demo)', `${addDays(today, 1)} 09:00`, `${addDays(today, 1)} 10:00`, 'Sala de reuniões', users[0], users[0], nowStr());
db.prepare("INSERT INTO meta(key,value) VALUES ('demo_seeded_at',?)").run(nowStr());
console.log(`Ambiente de demonstração criado em ${DB_FILE}`);
console.log('Acesso: coordenador@demo.local / demo1234 (também ana@, bruno@, carla@, diego@demo.local)');
db.close();
