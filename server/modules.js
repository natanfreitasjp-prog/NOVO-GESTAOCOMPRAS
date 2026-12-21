// Definição dos módulos de processos. É a fonte única usada pela API e pela interface.
// Para criar um novo módulo de processo: adicionar a tabela em schema.sql e uma entrada aqui.

export const TASK_STATUSES = [
  { key: 'a_fazer', label: 'A fazer', color: '#64748b' },
  { key: 'em_andamento', label: 'Em andamento', color: '#3b82f6' },
  { key: 'aguardando_fornecedor', label: 'Aguardando fornecedor', color: '#f59e0b' },
  { key: 'aguardando_aprovacao', label: 'Aguardando aprovação', color: '#a855f7' },
  { key: 'aguardando_terceiros', label: 'Aguardando terceiros', color: '#f97316' },
  { key: 'em_validacao', label: 'Em validação', color: '#06b6d4' },
  { key: 'concluido', label: 'Concluído', color: '#22c55e' },
  { key: 'cancelado', label: 'Cancelado', color: '#94a3b8' },
];
export const TASK_OPEN = ['a_fazer', 'em_andamento', 'aguardando_fornecedor', 'aguardando_aprovacao', 'aguardando_terceiros', 'em_validacao'];
export const TASK_WAITING = ['aguardando_fornecedor', 'aguardando_aprovacao', 'aguardando_terceiros'];

export const PLANNED_KINDS = [
  'Ligação para fornecedor', 'Solicitação de proposta', 'Follow-up de pedido', 'Cobrança de entrega',
  'Análise de propostas', 'Emissão de pedido', 'Contratação', 'Conferência de documentos',
  'Acompanhamento de nota fiscal', 'Outro',
];

const s = (label, color, extra = {}) => ({ label, color, ...extra });

export const MODULES = {
  pedidos: {
    key: 'pedidos', table: 'purchase_orders', entity: 'purchase_order',
    label: 'Pedidos de compras', singular: 'Pedido de compra', icon: 'ShoppingCart',
    titleField: 'number', titlePrefix: 'Pedido ', ownerField: 'buyer_id', statusField: 'status',
    statuses: [
      s('Em cotação', '#64748b'), s('Aguardando aprovação', '#a855f7'), s('Aprovado', '#6366f1'),
      s('Pedido emitido', '#0ea5e9'), s('Aguardando fornecedor', '#f59e0b'), s('Em produção', '#eab308'),
      s('Aguardando faturamento', '#f97316'), s('Em transporte', '#3b82f6'), s('Entrega parcial', '#14b8a6'),
      s('Entregue', '#22c55e', { closed: true }), s('Cancelado', '#94a3b8', { closed: true }),
    ],
    fields: [
      { name: 'number', label: 'Número do pedido', type: 'text', required: true, list: true },
      { name: 'description', label: 'Descrição / itens', type: 'textarea' },
      { name: 'project_id', label: 'Projeto ou obra', type: 'project', list: true },
      { name: 'buyer_id', label: 'Comprador responsável', type: 'user', list: true },
      { name: 'supplier_id', label: 'Fornecedor', type: 'supplier', list: true },
      { name: 'requested_at', label: 'Data de solicitação', type: 'date' },
      { name: 'issued_at', label: 'Data de emissão do pedido', type: 'date' },
      { name: 'total_value', label: 'Valor total', type: 'money', list: true },
      { name: 'expected_delivery', label: 'Previsão de entrega', type: 'date', list: true, tracked: true },
      { name: 'delivered_at', label: 'Data efetiva de entrega', type: 'date' },
      { name: 'status', label: 'Status', type: 'status', list: true },
      { name: 'approval_status', label: 'Status de aprovação', type: 'select', options: ['Pendente', 'Em aprovação', 'Aprovado', 'Reprovado'] },
      { name: 'delivery_status', label: 'Status de entrega', type: 'select', options: ['Não entregue', 'Entrega parcial', 'Entregue', 'Atrasado'] },
      { name: 'invoice_status', label: 'Status da nota fiscal', type: 'select', options: ['Não lançada', 'Recebida', 'Lançada', 'Não se aplica'] },
      { name: 'next_followup', label: 'Próximo follow-up', type: 'date', list: true },
      { name: 'notes', label: 'Observações', type: 'textarea' },
    ],
    events: [{ kind: 'followup', label: 'Follow-up', forecastField: 'expected_delivery' }],
    dueField: 'expected_delivery', doneField: 'delivered_at',
    calendar: [
      { field: 'expected_delivery', label: 'Entrega prevista', category: 'entregas' },
      { field: 'next_followup', label: 'Follow-up', category: 'followups' },
    ],
  },
  locacoes: {
    key: 'locacoes', table: 'rentals', entity: 'rental',
    label: 'Locações de equipamentos', singular: 'Locação', icon: 'Truck',
    titleField: 'equipment', ownerField: 'owner_id', statusField: 'status',
    statuses: [
      s('Solicitação de locação', '#64748b'), s('Aguardando aprovação', '#a855f7'), s('Contratação em andamento', '#0ea5e9'),
      s('Locação ativa', '#22c55e', { active: true }), s('Aguardando renovação', '#f59e0b', { active: true }),
      s('Aguardando retirada', '#f97316', { active: true }), s('Devolvido', '#14b8a6', { closed: true }), s('Encerrado', '#94a3b8', { closed: true }),
    ],
    fields: [
      { name: 'contract_number', label: 'Nº do contrato ou pedido', type: 'text', required: true, list: true },
      { name: 'equipment', label: 'Equipamento locado', type: 'text', required: true, list: true },
      { name: 'quantity', label: 'Quantidade', type: 'number' },
      { name: 'supplier_id', label: 'Fornecedor', type: 'supplier', list: true },
      { name: 'project_id', label: 'Projeto ou obra', type: 'project', list: true },
      { name: 'owner_id', label: 'Responsável interno', type: 'user', list: true },
      { name: 'start_date', label: 'Início da locação', type: 'date' },
      { name: 'expected_return', label: 'Devolução prevista', type: 'date', list: true, tracked: true },
      { name: 'returned_at', label: 'Devolução efetiva', type: 'date' },
      { name: 'value', label: 'Valor', type: 'money', list: true, valueTracked: true },
      { name: 'value_period', label: 'Valor por', type: 'select', options: ['Mensal', 'Diário', 'Semanal'] },
      { name: 'billing_period', label: 'Periodicidade de cobrança', type: 'select', options: ['Mensal', 'Quinzenal', 'Semanal', 'Por medição', 'Única'] },
      { name: 'status', label: 'Status', type: 'status', list: true },
      { name: 'notes', label: 'Observações', type: 'textarea' },
    ],
    events: [
      { kind: 'prorrogacao', label: 'Prorrogação', forecastField: 'expected_return' },
      { kind: 'registro', label: 'Registro / contato' },
    ],
    dueField: 'expected_return', doneField: 'returned_at',
    calendar: [{ field: 'expected_return', label: 'Vencimento de locação', category: 'locacoes' }],
  },
  servicos: {
    key: 'servicos', table: 'services', entity: 'service',
    label: 'Contratação de serviços', singular: 'Contratação', icon: 'Briefcase',
    titleField: 'service', ownerField: 'owner_id', statusField: 'stage',
    statuses: [
      s('Solicitação recebida', '#64748b'), s('Prospecção de fornecedores', '#6366f1'), s('Recebimento de propostas', '#0ea5e9'),
      s('Equalização comercial', '#06b6d4'), s('Aprovação', '#a855f7'), s('Negociação', '#f59e0b'),
      s('Contratação', '#f97316'), s('Execução', '#3b82f6', { active: true }), s('Medição', '#14b8a6', { active: true }),
      s('Encerramento', '#22c55e', { closed: true }), s('Cancelado', '#94a3b8', { closed: true }),
    ],
    fields: [
      { name: 'service', label: 'Serviço solicitado', type: 'text', required: true, list: true },
      { name: 'supplier_id', label: 'Empresa contratada', type: 'supplier', list: true },
      { name: 'project_id', label: 'Projeto ou obra', type: 'project', list: true },
      { name: 'owner_id', label: 'Responsável interno', type: 'user', list: true },
      { name: 'opened_at', label: 'Data de abertura', type: 'date' },
      { name: 'expected_hiring', label: 'Previsão de contratação', type: 'date', list: true, tracked: true },
      { name: 'hired_at', label: 'Data efetiva da contratação', type: 'date' },
      { name: 'value', label: 'Valor contratado', type: 'money', list: true },
      { name: 'approval_status', label: 'Status da aprovação', type: 'select', options: ['Pendente', 'Em aprovação', 'Aprovado', 'Reprovado'] },
      { name: 'execution_deadline', label: 'Prazo de execução', type: 'date', tracked: true },
      { name: 'contract_end', label: 'Vencimento do contrato', type: 'date', tracked: true },
      { name: 'required_docs', label: 'Documentação necessária', type: 'textarea' },
      { name: 'contract_ref', label: 'Contrato ou pedido relacionado', type: 'text' },
      { name: 'stage', label: 'Etapa', type: 'status', list: true },
      { name: 'notes', label: 'Observações', type: 'textarea' },
    ],
    events: [
      { kind: 'registro', label: 'Registro / contato' },
      { kind: 'medicao', label: 'Medição', hasValue: true },
    ],
    dueField: 'expected_hiring', doneField: 'hired_at',
    calendar: [
      { field: 'expected_hiring', label: 'Contratação prevista', category: 'contratacoes' },
      { field: 'contract_end', label: 'Vencimento de contrato', category: 'contratacoes' },
    ],
  },
  fretes: {
    key: 'fretes', table: 'freights', entity: 'freight',
    label: 'Fretes e envios', singular: 'Frete', icon: 'Package',
    titleField: 'number', titlePrefix: 'Frete ', ownerField: 'owner_id', statusField: 'status',
    statuses: [
      s('Solicitado', '#64748b'), s('Aguardando cotação', '#6366f1'), s('Aguardando aprovação', '#a855f7'),
      s('Frete contratado', '#0ea5e9'), s('Aguardando coleta', '#f59e0b'), s('Coletado', '#06b6d4'),
      s('Em trânsito', '#3b82f6'), s('Entrega realizada', '#22c55e', { closed: true }),
      s('Ocorrência', '#ef4444'), s('Cancelado', '#94a3b8', { closed: true }),
    ],
    fields: [
      { name: 'number', label: 'Nº da solicitação', type: 'text', required: true, list: true },
      { name: 'carrier_id', label: 'Transportadora', type: 'supplier', list: true },
      { name: 'origin', label: 'Origem', type: 'text', list: true },
      { name: 'destination', label: 'Destino', type: 'text', list: true },
      { name: 'project_id', label: 'Projeto relacionado', type: 'project' },
      { name: 'material', label: 'Material transportado', type: 'text' },
      { name: 'owner_id', label: 'Responsável', type: 'user', list: true },
      { name: 'purchase_order_id', label: 'Pedido de compra', type: 'purchase_order' },
      { name: 'requested_at', label: 'Data de solicitação', type: 'date' },
      { name: 'expected_pickup', label: 'Coleta prevista', type: 'date', tracked: true },
      { name: 'expected_delivery', label: 'Entrega prevista', type: 'date', list: true, tracked: true },
      { name: 'delivered_at', label: 'Entrega efetiva', type: 'date' },
      { name: 'value', label: 'Valor do frete', type: 'money' },
      { name: 'invoice_number', label: 'Nº da nota fiscal', type: 'text' },
      { name: 'cte_number', label: 'Nº do CT-e', type: 'text' },
      { name: 'tracking_code', label: 'Código de rastreamento', type: 'text' },
      { name: 'status', label: 'Status', type: 'status', list: true },
      { name: 'notes', label: 'Observações', type: 'textarea' },
    ],
    events: [
      { kind: 'ocorrencia', label: 'Ocorrência', forecastField: 'expected_delivery' },
      { kind: 'registro', label: 'Atualização / contato', forecastField: 'expected_delivery' },
    ],
    dueField: 'expected_delivery', doneField: 'delivered_at',
    calendar: [
      { field: 'expected_pickup', label: 'Coleta', category: 'fretes' },
      { field: 'expected_delivery', label: 'Entrega de frete', category: 'fretes' },
    ],
  },
  fiscal: {
    key: 'fiscal', table: 'fiscal_docs', entity: 'fiscal_doc',
    label: 'Notas fiscais e CT-e', singular: 'Documento fiscal', icon: 'FileText',
    titleField: 'number', titleFrom: ['doc_type', 'number'], ownerField: 'owner_id', statusField: 'status',
    statuses: [
      s('Aguardando emissão', '#64748b'), s('Emitido', '#6366f1'), s('Aguardando recebimento', '#0ea5e9'),
      s('Recebido', '#06b6d4'), s('Em conferência', '#3b82f6'), s('Divergência identificada', '#ef4444'),
      s('Aguardando correção', '#f97316'), s('Aguardando lançamento', '#f59e0b'),
      s('Lançado no ERP', '#22c55e', { closed: true }), s('Finalizado', '#14b8a6', { closed: true }),
    ],
    fields: [
      { name: 'doc_type', label: 'Tipo de documento', type: 'select', required: true, list: true,
        options: ['NF-e', 'NFS-e', 'CT-e', 'MDF-e', 'XML', 'DANFE', 'NF de entrada', 'NF de serviço', 'Outro'] },
      { name: 'number', label: 'Número', type: 'text', required: true, list: true },
      { name: 'series', label: 'Série', type: 'text' },
      { name: 'access_key', label: 'Chave de acesso', type: 'text', pattern: '^[0-9 ]{0,60}$' },
      { name: 'supplier_id', label: 'Fornecedor ou transportadora', type: 'supplier', list: true },
      { name: 'cnpj', label: 'CNPJ', type: 'text' },
      { name: 'value', label: 'Valor', type: 'money', list: true },
      { name: 'issued_at', label: 'Data de emissão', type: 'date' },
      { name: 'received_at', label: 'Data de recebimento', type: 'date', list: true },
      { name: 'purchase_order_id', label: 'Pedido de compra', type: 'purchase_order', list: true },
      { name: 'freight_id', label: 'Frete vinculado', type: 'freight' },
      { name: 'project_id', label: 'Projeto ou obra', type: 'project' },
      { name: 'owner_id', label: 'Responsável pelo acompanhamento', type: 'user', list: true },
      { name: 'status', label: 'Status documental', type: 'status', list: true },
      { name: 'erp_posted_at', label: 'Lançamento no ERP', type: 'date' },
      { name: 'notes', label: 'Observações', type: 'textarea' },
    ],
    events: [{ kind: 'registro', label: 'Registro / conferência' }],
    dueField: null, doneField: 'erp_posted_at',
    calendar: [],
  },
};

export const ENTITY_TO_MODULE = Object.fromEntries(Object.values(MODULES).map((m) => [m.entity, m]));

export function moduleTitle(mod, row) {
  if (!row) return '';
  if (mod.titleFrom) return mod.titleFrom.map((f) => row[f]).filter(Boolean).join(' ');
  return (mod.titlePrefix || '') + (row[mod.titleField] ?? '');
}

export function isClosed(mod, status) {
  return !!mod.statuses.find((x) => x.label === status)?.closed;
}
