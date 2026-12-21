import { db, nowStr } from '../db.js';
import { dispatchExternal } from '../integrations/channels.js';

const ins = db.prepare(`INSERT OR IGNORE INTO notifications(user_id,type,title,body,link,dedupe_key,created_at)
  VALUES (?,?,?,?,?,?,?)`);

export function notify(userId, type, title, body = null, link = null, dedupeKey = null) {
  if (!userId) return;
  const r = ins.run(userId, type, title, body, link, dedupeKey, nowStr());
  if (r.changes) dispatchExternal(userId, { type, title, body, link }).catch(() => {});
}

export function coordinatorIds() {
  return db.prepare("SELECT id FROM users WHERE role='coordenador' AND active=1").all().map((r) => r.id);
}

export function notifyCoordinators(type, title, body, link, dedupeKey, exceptId) {
  for (const id of coordinatorIds()) if (id !== exceptId) notify(id, type, title, body, link, dedupeKey);
}
