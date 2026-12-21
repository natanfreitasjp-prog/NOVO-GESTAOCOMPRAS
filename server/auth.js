import jwt from 'jsonwebtoken';
import { db } from './db.js';
import { JWT_SECRET } from './config.js';

export const COOKIE = 'cc_session';

export function signSession(user) {
  return jwt.sign({ uid: user.id }, JWT_SECRET, { expiresIn: '12h' });
}

export function publicUser(u) {
  if (!u) return null;
  const { password_hash, ...rest } = u;
  return rest;
}

export function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE] || (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!token) return res.status(401).json({ error: 'Não autenticado' });
  try {
    const { uid } = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT * FROM users WHERE id=? AND active=1').get(uid);
    if (!user) return res.status(401).json({ error: 'Sessão inválida' });
    req.user = publicUser(user);
    req.isCoord = user.role === 'coordenador';
    next();
  } catch {
    return res.status(401).json({ error: 'Sessão expirada' });
  }
}

export function requireCoord(req, res, next) {
  if (!req.isCoord) return res.status(403).json({ error: 'Apenas coordenadores/administradores podem realizar esta ação' });
  next();
}

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const forbid = (msg = 'Sem permissão para esta ação') => { throw new HttpError(403, msg); };
export const notFound = (msg = 'Registro não encontrado') => { throw new HttpError(404, msg); };
export const bad = (msg) => { throw new HttpError(400, msg); };
