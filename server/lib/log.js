// server/lib/log.js — audit trail
import { run } from '../db.js';
import { nowIso } from './util.js';

export async function logActivity(req, action, entity = null, entityId = null, meta = null) {
  try {
    await run(
      `INSERT INTO activity_log (user_id, user_name, action, entity, entity_id, meta, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req?.user?.id ?? null,
        req?.user?.name ?? 'system',
        action,
        entity,
        entityId != null ? String(entityId) : null,
        meta ? JSON.stringify(meta) : null,
        nowIso(),
      ]
    );
  } catch (err) {
    console.error('[activity_log]', err.message);
  }
}
