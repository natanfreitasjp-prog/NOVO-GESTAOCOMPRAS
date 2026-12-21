import { db, nowStr } from '../db.js';

const insAudit = db.prepare(`INSERT INTO audit_log(entity_type,entity_id,user_id,action,field,old_value,new_value,created_at)
  VALUES (?,?,?,?,?,?,?,?)`);

const str = (v) => (v === null || v === undefined || v === '' ? null : String(v));

export function audit(entityType, entityId, userId, action, field = null, oldV = null, newV = null) {
  insAudit.run(entityType, entityId, userId, action, field, str(oldV), str(newV), nowStr());
}

// Registra cada campo alterado entre o registro antigo e o novo
export function auditDiff(entityType, entityId, userId, before, after, labels = {}) {
  const changed = [];
  for (const k of Object.keys(after)) {
    if (k === 'updated_at') continue;
    if (str(before?.[k]) !== str(after[k])) {
      insAudit.run(entityType, entityId, userId, 'alteracao', labels[k] || k, str(before?.[k]), str(after[k]), nowStr());
      changed.push(k);
    }
  }
  return changed;
}

const insDate = db.prepare(`INSERT INTO date_changes(entity_type,entity_id,field,old_value,new_value,reason,user_id,created_at)
  VALUES (?,?,?,?,?,?,?,?)`);
export function recordDateChange(entityType, entityId, field, oldV, newV, reason, userId) {
  insDate.run(entityType, entityId, field, oldV ?? null, newV ?? null, reason || null, userId, nowStr());
}

export function auditTrail(entityType, entityId) {
  return db.prepare(`SELECT a.*, u.name user_name FROM audit_log a LEFT JOIN users u ON u.id=a.user_id
    WHERE entity_type=? AND entity_id=? ORDER BY a.id DESC LIMIT 300`).all(entityType, entityId);
}
export function dateChanges(entityType, entityId) {
  return db.prepare(`SELECT d.*, u.name user_name FROM date_changes d LEFT JOIN users u ON u.id=d.user_id
    WHERE entity_type=? AND entity_id=? ORDER BY d.id DESC`).all(entityType, entityId);
}
