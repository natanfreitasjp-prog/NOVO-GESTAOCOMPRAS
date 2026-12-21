import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db, nowStr } from '../db.js';
import { COOKIE, signSession, publicUser, requireAuth, bad } from '../auth.js';
import { audit } from '../services/audit.js';
import { APP_ENV } from '../config.js';

const r = Router();
const attempts = new Map(); // limite simples de tentativas por IP

const cookieOpts = () => ({ httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE === '1', maxAge: 12 * 3600 * 1000 });
export const COLORS = ['#6366f1', '#0ea5e9', '#14b8a6', '#f59e0b', '#ef4444', '#a855f7', '#ec4899', '#84cc16', '#f97316'];

export function validatePassword(p) {
  if (!p || p.length < 8) bad('A senha deve ter pelo menos 8 caracteres');
}

r.get('/status', (req, res) => {
  const users = db.prepare('SELECT COUNT(*) c FROM users').get().c;
  res.json({ needsSetup: users === 0, environment: APP_ENV });
});

// Primeiro acesso: cria o administrador (somente quando não há usuários)
r.post('/setup', (req, res) => {
  if (db.prepare('SELECT COUNT(*) c FROM users').get().c > 0) bad('O sistema já foi configurado');
  const { name, email, password, cargo, departamento } = req.body || {};
  if (!name?.trim() || !email?.trim()) bad('Informe nome e e-mail');
  validatePassword(password);
  const info = db.prepare(`INSERT INTO users(name,email,password_hash,role,cargo,departamento,avatar_color,created_at) VALUES (?,?,?,?,?,?,?,?)`)
    .run(name.trim(), email.trim(), bcrypt.hashSync(password, 10), 'coordenador', cargo || 'Coordenador de Compras', departamento || 'Compras e Suprimentos', COLORS[0], nowStr());
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid);
  audit('user', user.id, user.id, 'criacao', null, null, 'Administrador inicial');
  res.cookie(COOKIE, signSession(user), cookieOpts());
  res.json(publicUser(user));
});

r.post('/login', (req, res) => {
  const ip = req.ip;
  const a = attempts.get(ip) || { n: 0, t: Date.now() };
  if (Date.now() - a.t > 15 * 60 * 1000) { a.n = 0; a.t = Date.now(); }
  if (a.n >= 10) return res.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos.' });
  const { email, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(String(email || '').trim());
  if (!user || !bcrypt.compareSync(String(password || ''), user.password_hash)) {
    a.n++; attempts.set(ip, a);
    return res.status(401).json({ error: 'E-mail ou senha inválidos' });
  }
  if (!user.active) return res.status(403).json({ error: 'Usuário inativo. Procure o coordenador.' });
  attempts.delete(ip);
  db.prepare('UPDATE users SET last_login_at=? WHERE id=?').run(nowStr(), user.id);
  audit('user', user.id, user.id, 'login');
  res.cookie(COOKIE, signSession(user), cookieOpts());
  res.json(publicUser(user));
});

r.post('/logout', (req, res) => { res.clearCookie(COOKIE); res.json({ ok: true }); });

r.get('/me', requireAuth, (req, res) => res.json({ ...req.user, environment: APP_ENV }));

r.post('/password', requireAuth, (req, res) => {
  const { current, password } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  if (!bcrypt.compareSync(String(current || ''), u.password_hash)) bad('Senha atual incorreta');
  validatePassword(password);
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(password, 10), u.id);
  audit('user', u.id, u.id, 'alteracao', 'Senha', null, '(alterada)');
  res.json({ ok: true });
});

export default r;
