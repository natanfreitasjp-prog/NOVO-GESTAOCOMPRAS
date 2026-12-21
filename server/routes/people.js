import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db, nowStr, todayStr } from '../db.js';
import { requireCoord, bad, notFound, forbid, publicUser } from '../auth.js';
import { audit, auditDiff } from '../services/audit.js';
import { COLORS, validatePassword } from './auth.js';
import { TASK_OPEN } from '../modules.js';

export const users = Router();
const OPEN = TASK_OPEN.map((s) => `'${s}'`).join(',');

// Lista mínima para seleção (todos os usuários autenticados)
users.get('/lookup', (req, res) => {
  res.json(db.prepare('SELECT id, name, avatar_color, avatar_url, cargo, departamento, role, active FROM users ORDER BY active DESC, name').all());
});

users.get('/', (req, res) => {
  const rows = db.prepare(`SELECT u.*,
    (SELECT COUNT(*) FROM tasks t WHERE t.assignee_id=u.id AND t.status IN (${OPEN})) open_tasks,
    (SELECT COUNT(*) FROM tasks t WHERE t.assignee_id=u.id AND t.status IN (${OPEN}) AND t.due_date < @today) late_tasks,
    (SELECT GROUP_CONCAT(p.name, ', ') FROM project_members pm JOIN projects p ON p.id=pm.project_id WHERE pm.user_id=u.id) projects
    FROM users u ORDER BY u.active DESC, u.name`).all({ today: todayStr() }).map(publicUser);
  res.json(req.isCoord ? rows : rows.map(({ email, last_login_at, ...x }) => x));
});

users.post('/', requireCoord, (req, res) => {
  const b = req.body || {};
  if (!b.name?.trim() || !b.email?.trim()) bad('Informe nome e e-mail');
  validatePassword(b.password);
  if (db.prepare('SELECT id FROM users WHERE email=?').get(b.email.trim())) bad('Já existe um usuário com este e-mail');
  const n = db.prepare('SELECT COUNT(*) c FROM users').get().c;
  const info = db.prepare(`INSERT INTO users(name,email,password_hash,role,cargo,departamento,avatar_color,avatar_url,active,created_at)
    VALUES (?,?,?,?,?,?,?,?,1,?)`).run(b.name.trim(), b.email.trim(), bcrypt.hashSync(b.password, 10),
    b.role === 'coordenador' ? 'coordenador' : 'colaborador', b.cargo || null, b.departamento || null, b.avatar_color || COLORS[n % COLORS.length], b.avatar_url || null, nowStr());
  const id = Number(info.lastInsertRowid);
  setProjects(id, b.project_ids);
  audit('user', id, req.user.id, 'criacao', null, null, b.name.trim());
  res.status(201).json(publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(id)));
});

function setProjects(userId, ids) {
  if (!Array.isArray(ids)) return;
  db.prepare('DELETE FROM project_members WHERE user_id=?').run(userId);
  const ins = db.prepare('INSERT OR IGNORE INTO project_members(project_id,user_id) VALUES (?,?)');
  for (const p of ids) ins.run(p, userId);
}

users.get('/:id', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id);
  if (!u) notFound();
  const project_ids = db.prepare('SELECT project_id FROM project_members WHERE user_id=?').all(u.id).map((x) => x.project_id);
  res.json({ ...publicUser(u), project_ids });
});

users.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const before = db.prepare('SELECT * FROM users WHERE id=?').get(id);
  if (!before) notFound();
  const self = id === req.user.id;
  if (!req.isCoord && !self) forbid();
  const b = req.body || {};
  const allowed = req.isCoord ? ['name', 'email', 'role', 'cargo', 'departamento', 'avatar_color', 'avatar_url', 'active'] : ['name', 'avatar_color', 'avatar_url'];
  const patch = {};
  for (const k of allowed) if (k in b) patch[k] = b[k] === '' ? null : b[k];
  if ('role' in patch && !['colaborador', 'coordenador'].includes(patch.role)) bad('Perfil inválido');
  if ('active' in patch) patch.active = patch.active ? 1 : 0;
  if (self && (patch.active === 0 || patch.role === 'colaborador') && before.role === 'coordenador') {
    const others = db.prepare("SELECT COUNT(*) c FROM users WHERE role='coordenador' AND active=1 AND id<>?").get(id).c;
    if (!others) bad('É preciso manter ao menos um coordenador ativo');
  }
  if (Object.keys(patch).length) {
    db.prepare(`UPDATE users SET ${Object.keys(patch).map((k) => `${k}=@${k}`).join(',')} WHERE id=@id`).run({ ...patch, id });
    auditDiff('user', id, req.user.id, before, patch, { name: 'Nome', email: 'E-mail', role: 'Perfil', cargo: 'Cargo', departamento: 'Departamento', active: 'Ativo' });
  }
  if (req.isCoord && Array.isArray(b.project_ids)) setProjects(id, b.project_ids);
  if (req.isCoord && b.password) {
    validatePassword(b.password);
    db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(b.password, 10), id);
    audit('user', id, req.user.id, 'alteracao', 'Senha', null, '(redefinida pelo coordenador)');
  }
  res.json(publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(id)));
});

// Projetos e obras
export const projects = Router();
projects.get('/', (req, res) => {
  res.json(db.prepare(`SELECT p.*, u.name manager_name,
    (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id AND t.status IN (${OPEN})) open_tasks,
    (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id AND t.status IN (${OPEN}) AND t.due_date < @today) late_tasks,
    (SELECT COUNT(*) FROM purchase_orders o WHERE o.project_id=p.id AND o.status NOT IN ('Entregue','Cancelado')) open_orders,
    (SELECT GROUP_CONCAT(u2.name, ', ') FROM project_members pm JOIN users u2 ON u2.id=pm.user_id WHERE pm.project_id=p.id) members
    FROM projects p LEFT JOIN users u ON u.id=p.manager_id ORDER BY p.status, p.name`).all({ today: todayStr() }));
});
projects.post('/', requireCoord, (req, res) => {
  const b = req.body || {};
  if (!b.name?.trim()) bad('Informe o nome do projeto');
  const info = db.prepare('INSERT INTO projects(code,name,client,manager_id,status,description,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(b.code || null, b.name.trim(), b.client || null, b.manager_id || null, b.status || 'Ativo', b.description || null, nowStr());
  const id = Number(info.lastInsertRowid);
  setMembers(id, b.member_ids);
  audit('project', id, req.user.id, 'criacao', null, null, b.name.trim());
  res.status(201).json(db.prepare('SELECT * FROM projects WHERE id=?').get(id));
});
function setMembers(pid, ids) {
  if (!Array.isArray(ids)) return;
  db.prepare('DELETE FROM project_members WHERE project_id=?').run(pid);
  const ins = db.prepare('INSERT OR IGNORE INTO project_members(project_id,user_id) VALUES (?,?)');
  for (const u of ids) ins.run(pid, u);
}
projects.put('/:id', requireCoord, (req, res) => {
  const before = db.prepare('SELECT * FROM projects WHERE id=?').get(req.params.id);
  if (!before) notFound();
  const patch = {};
  for (const k of ['code', 'name', 'client', 'manager_id', 'status', 'description']) if (k in req.body) patch[k] = req.body[k] === '' ? null : req.body[k];
  if (Object.keys(patch).length) {
    db.prepare(`UPDATE projects SET ${Object.keys(patch).map((k) => `${k}=@${k}`).join(',')} WHERE id=@id`).run({ ...patch, id: before.id });
    auditDiff('project', before.id, req.user.id, before, patch, { name: 'Nome', client: 'Cliente', manager_id: 'Responsável', status: 'Status' });
  }
  setMembers(before.id, req.body.member_ids);
  res.json(db.prepare('SELECT * FROM projects WHERE id=?').get(before.id));
});

// Fornecedores e transportadoras
export const suppliers = Router();
suppliers.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM suppliers ORDER BY active DESC, name').all());
});
suppliers.post('/', (req, res) => {
  const b = req.body || {};
  if (!b.name?.trim()) bad('Informe o nome');
  const info = db.prepare('INSERT INTO suppliers(name,cnpj,kind,contact,phone,email,erp_code,created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(b.name.trim(), b.cnpj || null, b.kind || 'Fornecedor', b.contact || null, b.phone || null, b.email || null, b.erp_code || null, nowStr());
  audit('supplier', info.lastInsertRowid, req.user.id, 'criacao', null, null, b.name.trim());
  res.status(201).json(db.prepare('SELECT * FROM suppliers WHERE id=?').get(info.lastInsertRowid));
});
suppliers.put('/:id', (req, res) => {
  const before = db.prepare('SELECT * FROM suppliers WHERE id=?').get(req.params.id);
  if (!before) notFound();
  const patch = {};
  for (const k of ['name', 'cnpj', 'kind', 'contact', 'phone', 'email', 'erp_code', 'active']) if (k in req.body) patch[k] = req.body[k] === '' ? null : req.body[k];
  if ('active' in patch && !req.isCoord) forbid();
  if ('active' in patch) patch.active = patch.active ? 1 : 0;
  if (Object.keys(patch).length) {
    db.prepare(`UPDATE suppliers SET ${Object.keys(patch).map((k) => `${k}=@${k}`).join(',')} WHERE id=@id`).run({ ...patch, id: before.id });
    auditDiff('supplier', before.id, req.user.id, before, patch);
  }
  res.json(db.prepare('SELECT * FROM suppliers WHERE id=?').get(before.id));
});
