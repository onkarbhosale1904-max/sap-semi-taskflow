const db = require('../config/db');

async function logAudit({ userId, action, entityType, entityId, ipAddress, metadata = {} }) {
  try {
    await db.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, ip_address, metadata)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId || null, action, entityType, entityId ? String(entityId) : null, ipAddress || null, JSON.stringify(metadata)]
    );
  } catch (err) {
    console.error('[AuditLog Error]', err.message);
  }
}

module.exports = { logAudit };
