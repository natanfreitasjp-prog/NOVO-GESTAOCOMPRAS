-- Central de Gestão de Compras — esquema do banco (SQLite)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'colaborador' CHECK (role IN ('colaborador','coordenador')),
  cargo TEXT, departamento TEXT,
  avatar_color TEXT, avatar_url TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT, name TEXT NOT NULL, client TEXT,
  manager_id INTEGER REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'Ativo',
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS project_members (
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (project_id, user_id)
);

CREATE TABLE IF NOT EXISTS suppliers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, cnpj TEXT,
  kind TEXT NOT NULL DEFAULT 'Fornecedor',
  contact TEXT, phone TEXT, email TEXT,
  erp_code TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL DEFAULT '#6366f1',
  complexity INTEGER NOT NULL DEFAULT 2,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS priorities (
  key TEXT PRIMARY KEY,
  label TEXT NOT NULL, color TEXT NOT NULL,
  weight REAL NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);

CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  assignee_id INTEGER REFERENCES users(id),
  creator_id INTEGER REFERENCES users(id),
  opened_at TEXT NOT NULL DEFAULT (datetime('now')),
  due_date TEXT,
  original_due_date TEXT,
  started_at TEXT,
  completed_at TEXT,
  status TEXT NOT NULL DEFAULT 'a_fazer',
  priority TEXT NOT NULL DEFAULT 'media',
  category_id INTEGER REFERENCES categories(id),
  project_id INTEGER REFERENCES projects(id),
  supplier_id INTEGER REFERENCES suppliers(id),
  purchase_order_ref TEXT,
  notes TEXT,
  parent_id INTEGER REFERENCES tasks(id) ON DELETE CASCADE,
  progress INTEGER NOT NULL DEFAULT 0,
  complexity INTEGER,
  recurrence TEXT NOT NULL DEFAULT 'nenhuma',
  recurrence_source_id INTEGER,
  metrics_excluded TEXT,           -- 'duplicada' | 'retirada' | NULL
  cancel_reason TEXT,
  sort_order REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_tasks_assignee ON tasks(assignee_id, status);
CREATE INDEX IF NOT EXISTS ix_tasks_due ON tasks(due_date);

CREATE TABLE IF NOT EXISTS task_links (
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  related_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'relacionada',
  PRIMARY KEY (task_id, related_id)
);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL,
  user_id INTEGER REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_comments ON comments(entity_type, entity_id);

CREATE TABLE IF NOT EXISTS attachments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL,
  original_name TEXT NOT NULL, stored_name TEXT NOT NULL,
  mime TEXT, size INTEGER,
  user_id INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_attachments ON attachments(entity_type, entity_id);

-- Auditoria: toda alteração registra usuário, data e informação modificada
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL, entity_id INTEGER,
  user_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  field TEXT, old_value TEXT, new_value TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_audit ON audit_log(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS ix_audit_user ON audit_log(user_id, created_at);

-- Histórico de prazos/previsões (nunca apaga o prazo original)
CREATE TABLE IF NOT EXISTS date_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL,
  field TEXT NOT NULL,
  old_value TEXT, new_value TEXT,
  reason TEXT,
  user_id INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_date_changes ON date_changes(entity_type, entity_id);

-- Solicitações de alteração de prazo feitas por colaboradores
CREATE TABLE IF NOT EXISTS deadline_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  requested_by INTEGER REFERENCES users(id),
  current_due TEXT, requested_due TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente',
  decided_by INTEGER REFERENCES users(id),
  decided_at TEXT, decision_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Diário de bordo
CREATE TABLE IF NOT EXISTS diary_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  date TEXT NOT NULL,
  realizado TEXT, concluidas TEXT, pendentes TEXT, motivo_nao_conclusao TEXT,
  problemas TEXT, proximas_providencias TEXT, observacoes TEXT,
  closed_at TEXT, summary_json TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, date)
);

CREATE TABLE IF NOT EXISTS planned_activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  date TEXT NOT NULL, time TEXT,
  kind TEXT NOT NULL,
  description TEXT NOT NULL,
  supplier_id INTEGER REFERENCES suppliers(id),
  project_id INTEGER REFERENCES projects(id),
  related_type TEXT, related_id INTEGER,
  done INTEGER NOT NULL DEFAULT 0, done_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_planned ON planned_activities(user_id, date);

-- Processos (pedidos, locações, serviços, fretes, documentos fiscais)
CREATE TABLE IF NOT EXISTS purchase_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number TEXT NOT NULL,
  project_id INTEGER REFERENCES projects(id),
  buyer_id INTEGER REFERENCES users(id),
  supplier_id INTEGER REFERENCES suppliers(id),
  description TEXT,
  requested_at TEXT, issued_at TEXT,
  total_value REAL,
  expected_delivery TEXT, original_expected_delivery TEXT,
  delivered_at TEXT,
  status TEXT NOT NULL DEFAULT 'Em cotação',
  approval_status TEXT NOT NULL DEFAULT 'Pendente',
  delivery_status TEXT NOT NULL DEFAULT 'Não entregue',
  invoice_status TEXT NOT NULL DEFAULT 'Não lançada',
  next_followup TEXT,
  followup_interval_days INTEGER,
  notes TEXT,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rentals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contract_number TEXT NOT NULL,
  equipment TEXT NOT NULL,
  supplier_id INTEGER REFERENCES suppliers(id),
  project_id INTEGER REFERENCES projects(id),
  owner_id INTEGER REFERENCES users(id),
  start_date TEXT, expected_return TEXT, original_expected_return TEXT, returned_at TEXT,
  value REAL, value_period TEXT NOT NULL DEFAULT 'Mensal',
  billing_period TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'Solicitação de locação',
  notes TEXT,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  service TEXT NOT NULL,
  supplier_id INTEGER REFERENCES suppliers(id),
  project_id INTEGER REFERENCES projects(id),
  owner_id INTEGER REFERENCES users(id),
  opened_at TEXT, expected_hiring TEXT, original_expected_hiring TEXT, hired_at TEXT,
  value REAL,
  approval_status TEXT NOT NULL DEFAULT 'Pendente',
  execution_deadline TEXT,
  contract_end TEXT,
  required_docs TEXT,
  contract_ref TEXT,
  stage TEXT NOT NULL DEFAULT 'Solicitação recebida',
  notes TEXT,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS freights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number TEXT NOT NULL,
  carrier_id INTEGER REFERENCES suppliers(id),
  origin TEXT, destination TEXT,
  project_id INTEGER REFERENCES projects(id),
  material TEXT,
  owner_id INTEGER REFERENCES users(id),
  requested_at TEXT, expected_pickup TEXT, expected_delivery TEXT, original_expected_delivery TEXT, delivered_at TEXT,
  value REAL,
  invoice_number TEXT, cte_number TEXT, tracking_code TEXT,
  purchase_order_id INTEGER REFERENCES purchase_orders(id),
  status TEXT NOT NULL DEFAULT 'Solicitado',
  notes TEXT,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS fiscal_docs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doc_type TEXT NOT NULL,
  number TEXT NOT NULL, series TEXT, access_key TEXT,
  supplier_id INTEGER REFERENCES suppliers(id),
  cnpj TEXT,
  value REAL,
  issued_at TEXT, received_at TEXT,
  purchase_order_id INTEGER REFERENCES purchase_orders(id),
  freight_id INTEGER REFERENCES freights(id),
  project_id INTEGER REFERENCES projects(id),
  owner_id INTEGER REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'Aguardando emissão',
  erp_posted_at TEXT,
  notes TEXT,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Eventos de processo: follow-ups, ocorrências, prorrogações, medições
CREATE TABLE IF NOT EXISTS process_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  event_date TEXT NOT NULL,
  contact_name TEXT,
  supplier_id INTEGER REFERENCES suppliers(id),
  info TEXT,
  new_forecast TEXT,
  next_date TEXT,
  value REAL,
  notes TEXT,
  user_id INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_events ON process_events(entity_type, entity_id);

-- Histórico de valores (locações)
CREATE TABLE IF NOT EXISTS value_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL,
  old_value REAL, new_value REAL, reason TEXT,
  user_id INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Compromissos e reuniões
CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  start_at TEXT NOT NULL, end_at TEXT,
  location TEXT, description TEXT,
  user_id INTEGER REFERENCES users(id),
  project_id INTEGER REFERENCES projects(id),
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL, body TEXT,
  link TEXT,
  dedupe_key TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_notif_dedupe ON notifications(user_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_notif_user ON notifications(user_id, read_at);

CREATE TABLE IF NOT EXISTS goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  metric TEXT NOT NULL,
  target REAL NOT NULL,
  period TEXT NOT NULL DEFAULT 'mes',
  description TEXT,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
